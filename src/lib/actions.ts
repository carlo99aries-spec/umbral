"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import {
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  normalizeHandle,
  verifyPassword,
} from "./auth";
import { isReciprocalPair, loadProfile, raterScoreSnapshot } from "./profile";
import { raterWeight, resolveTier, round } from "./reputation";

export type ActionState = { error?: string; success?: string };

const signupSchema = z.object({
  displayName: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(48),
  handle: z
    .string()
    .trim()
    .transform(normalizeHandle)
    .refine((h) => h.length >= 3, "El usuario debe tener al menos 3 caracteres")
    .refine((h) => /^[a-z0-9][a-z0-9_.-]*$/.test(h), "Solo letras, números, punto, guion y guion bajo"),
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(200),
});

export async function signupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    displayName: formData.get("displayName"),
    handle: formData.get("handle"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { displayName, handle, email, password } = parsed.data;

  const existing = await prisma.user.findFirst({
    where: { OR: [{ handle }, { email }] },
    select: { handle: true, email: true },
  });

  if (existing) {
    return {
      error:
        existing.email === email
          ? "Ya existe una cuenta con ese correo"
          : "Ese nombre de usuario ya está tomado",
    };
  }

  const user = await prisma.user.create({
    data: {
      displayName,
      handle,
      email,
      passwordHash: await hashPassword(password),
      avatarHue: crypto.randomInt(0, 360),
    },
  });

  await createSession(user.id);
  redirect(`/u/${user.handle}`);
}

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(48, "El nombre no puede pasar de 48 caracteres"),
  bio: z
    .string()
    .trim()
    .max(280, "La bio no puede pasar de 280 caracteres")
    .default(""),
  avatarHue: z.coerce
    .number()
    .int("Color inválido")
    .min(0, "Color inválido")
    .max(359, "Color inválido"),
  avatarUrl: z
    .string()
    .max(64)
    .refine(
      (value) =>
        value === "" ||
        /^\/uploads\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png|webp|gif)$/i.test(value),
      "Foto de perfil inválida",
    )
    .transform((value) => value || null),
  coverUrl: z
    .string()
    .max(64)
    .refine(
      (value) =>
        value === "" ||
        /^\/uploads\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png|webp|gif)$/i.test(value),
      "Foto de portada inválida",
    )
    .transform((value) => value || null),
});

/**
 * Update the fields a person owns about themselves. Handle and email are
 * deliberately not editable here: the handle is the public address others
 * already share, and changing the email needs a verification flow we don't
 * have yet.
 */
export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = profileSchema.safeParse({
    displayName: formData.get("displayName"),
    bio: formData.get("bio") ?? "",
    avatarHue: formData.get("avatarHue") ?? 210,
    avatarUrl: formData.get("avatarUrl") ?? "",
    coverUrl: formData.get("coverUrl") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { displayName, bio, avatarHue, avatarUrl, coverUrl } = parsed.data;

  await prisma.user.update({
    where: { id: user.id },
    data: { displayName, bio, avatarHue, avatarUrl, coverUrl },
  });

  revalidatePath("/settings");
  revalidatePath(`/u/${user.handle}`);
  revalidatePath("/");
  revalidatePath("/cerca");
  revalidatePath("/perfil");

  return { success: "Perfil actualizado" };
}

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Escribe tu usuario o correo"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const id = parsed.data.identifier;
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: id.toLowerCase() }, { handle: normalizeHandle(id) }] },
  });

  // Same message for unknown user and bad password: no account enumeration.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "Usuario o contraseña incorrectos" };
  }
  if (user.suspended) {
    return { error: "Esta cuenta está suspendida" };
  }

  await createSession(user.id);
  redirect(`/u/${user.handle}`);
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

/**
 * Issue a single-use interaction code. You hand it to someone you actually
 * interacted with; they use it to rate you. Without a code, no rating.
 */
export async function createTokenAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const profile = await loadProfile(user.handle);
  const tier = profile
    ? resolveTier(profile.score.score, profile.score.sampleSize)
    : resolveTier(3.5, 0);

  const dailyLimit = tier.dailyCodes;

  const since = new Date(Date.now() - 86_400_000);
  const issuedToday = await prisma.interactionToken.count({
    where: { issuerId: user.id, createdAt: { gte: since } },
  });

  if (issuedToday >= dailyLimit) {
    return { error: `Tu nivel permite ${dailyLimit} código(s) de interacción al día.` };
  }

  const note = String(formData.get("note") ?? "").slice(0, 120);
  const code = crypto.randomBytes(5).toString("hex");

  await prisma.interactionToken.create({
    data: {
      code,
      issuerId: user.id,
      note,
      expiresAt: new Date(Date.now() + 24 * 3_600_000),
    },
  });

  revalidatePath("/settings");
  return { success: `/rate/${code}` };
}

const rateSchema = z.object({
  code: z.string().min(4),
  stars: z.coerce.number().int().min(1).max(5),
  note: z.string().trim().max(280).optional().default(""),
});

/** Apply a rating through an interaction code. */
export async function rateAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const rater = await getCurrentUser();
  if (!rater) redirect("/login");

  const parsed = rateSchema.safeParse({
    code: formData.get("code"),
    stars: formData.get("stars"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Calificación inválida" };
  }

  const { code, stars, note } = parsed.data;

  const token = await prisma.interactionToken.findUnique({
    where: { code },
    include: { issuer: true },
  });

  if (!token) return { error: "Código inválido" };
  if (token.usedAt) return { error: "Este código ya se usó" };
  if (token.expiresAt.getTime() < Date.now()) return { error: "Este código expiró" };
  if (token.issuerId === rater.id) return { error: "No puedes calificarte a ti mismo" };

  // One rating per subject per 30 days.
  const recent = await prisma.rating.findFirst({
    where: {
      raterId: rater.id,
      subjectId: token.issuerId,
      createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) },
    },
  });
  if (recent) return { error: "Ya calificaste a esta persona este mes" };

  const reciprocal = await isReciprocalPair(rater.id, token.issuerId, stars);
  const raterScore = await raterScoreSnapshot(rater.id);

  await prisma.$transaction([
    prisma.rating.create({
      data: {
        raterId: rater.id,
        subjectId: token.issuerId,
        stars,
        note,
        raterScore,
        weight: raterWeight(raterScore) * (reciprocal ? 0.35 : 1),
        reciprocal,
      },
    }),
    prisma.interactionToken.update({
      where: { id: token.id },
      data: { usedAt: new Date(), usedById: rater.id },
    }),
  ]);

  revalidatePath(`/u/${token.issuer.handle}`);
  redirect(`/u/${token.issuer.handle}?rated=1`);
}

/**
 * Rate a post, 1-5. Upsert: re-rating replaces your previous stars.
 *
 * This does NOT touch the author's reputation. Feed stars are a content
 * signal; reputation comes only from verified 1:1 interactions.
 */
export async function ratePostAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const postId = String(formData.get("postId") ?? "");
  const stars = Number(formData.get("stars"));

  if (!postId || !Number.isInteger(stars) || stars < 1 || stars > 5) return;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { authorId: true, author: { select: { handle: true } } },
  });
  if (!post) return;
  if (post.authorId === user.id) return; // no self-stars

  await prisma.postRating.upsert({
    where: { postId_raterId: { postId, raterId: user.id } },
    update: { stars },
    create: { postId, raterId: user.id, stars },
  });

  revalidatePath("/");
  revalidatePath(`/u/${post.author.handle}`);
}

export async function ratePlaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = z
    .object({
      placeId: z.string().min(1),
      stars: z.coerce.number().int().min(1).max(5),
    })
    .safeParse({
      placeId: formData.get("placeId"),
      stars: formData.get("stars"),
    });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Calificación del lugar inválida" };
  }

  const place = await prisma.place.findUnique({
    where: { id: parsed.data.placeId },
    select: { id: true },
  });
  if (!place) return { error: "No encontramos este lugar" };

  await prisma.placeRating.upsert({
    where: { placeId_raterId: { placeId: place.id, raterId: user.id } },
    update: { stars: parsed.data.stars },
    create: { placeId: place.id, raterId: user.id, stars: parsed.data.stars },
  });

  const posts = await prisma.post.findMany({
    where: { placeId: place.id },
    select: { author: { select: { handle: true } } },
  });
  revalidatePath("/");
  for (const handle of new Set(posts.map((post) => post.author.handle))) {
    revalidatePath(`/u/${handle}`);
  }
  return { success: "Calificación del lugar guardada" };
}

export async function createPostCommentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = z
    .object({
      postId: z.string().min(1),
      body: z.string().trim().min(1, "Escribe un comentario").max(500, "Máximo 500 caracteres"),
    })
    .safeParse({
      postId: formData.get("postId"),
      body: formData.get("body"),
    });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Comentario inválido" };
  }

  const post = await prisma.post.findUnique({
    where: { id: parsed.data.postId },
    select: { author: { select: { handle: true } } },
  });
  if (!post) return { error: "Publicación no encontrada" };

  await prisma.postComment.create({
    data: {
      postId: parsed.data.postId,
      userId: user.id,
      body: parsed.data.body,
    },
  });

  revalidatePath("/");
  revalidatePath(`/u/${post.author.handle}`);
  return { success: "Comentario publicado" };
}

const postMediaUrl = z
  .string()
  .trim()
  .max(2048, "El enlace es demasiado largo")
  .refine(
    (url) =>
      url === "" ||
      /^\/uploads\/[a-f0-9-]+\.(jpg|png|webp|gif|mp4|webm)$/i.test(url) ||
      /^https?:\/\/\S+$/i.test(url),
    "Usa un enlace HTTP(S) válido o un archivo subido",
  );

const createPostSchema = z
  .object({
    caption: z.string().trim().max(280, "El texto no puede superar 280 caracteres"),
    imageUrl: postMediaUrl,
    videoUrl: postMediaUrl,
    placeOsmId: z.string().trim().max(100),
    placeName: z.string().trim().max(200),
    placeDisplayName: z.string().trim().max(500),
    placeLatitude: z.string(),
    placeLongitude: z.string(),
  })
  .superRefine((data, context) => {
    if (data.imageUrl && data.videoUrl) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Adjunta una imagen o un video, no ambos en la misma publicación",
        path: ["imageUrl"],
      });
    }

    if (!data.caption && !data.imageUrl && !data.videoUrl && !data.placeOsmId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Escribe algo, adjunta un medio o agrega una ubicación",
        path: ["caption"],
      });
    }

    const hasPlaceDetails =
      data.placeName !== "" ||
      data.placeDisplayName !== "" ||
      data.placeLatitude !== "" ||
      data.placeLongitude !== "";

    if (data.placeOsmId) {
      const latitude = Number(data.placeLatitude);
      const longitude = Number(data.placeLongitude);
      if (
        !/^(node|way|relation):\d+$/.test(data.placeOsmId) ||
        !data.placeName ||
        !data.placeDisplayName ||
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Selecciona una ubicación válida de los resultados",
          path: ["placeOsmId"],
        });
      }
    } else if (hasPlaceDetails) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vuelve a seleccionar la ubicación de la lista",
        path: ["placeOsmId"],
      });
    }
  });

/** Publish text, one optional media file, and one optional OpenStreetMap place. */
export async function createPostAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = createPostSchema.safeParse({
    caption: formData.get("caption") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    videoUrl: formData.get("videoUrl") ?? "",
    placeOsmId: formData.get("placeOsmId") ?? "",
    placeName: formData.get("placeName") ?? "",
    placeDisplayName: formData.get("placeDisplayName") ?? "",
    placeLatitude: formData.get("placeLatitude") ?? "",
    placeLongitude: formData.get("placeLongitude") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "La publicación tiene datos inválidos" };
  }

  await prisma.$transaction(async (tx) => {
    let placeId: string | undefined;
    if (parsed.data.placeOsmId) {
      const place = await tx.place.upsert({
        where: { osmId: parsed.data.placeOsmId },
        update: {},
        create: {
          osmId: parsed.data.placeOsmId,
          name: parsed.data.placeName,
          displayName: parsed.data.placeDisplayName,
          latitude: Number(parsed.data.placeLatitude),
          longitude: Number(parsed.data.placeLongitude),
        },
      });
      placeId = place.id;
    }

    await tx.post.create({
      data: {
        authorId: user.id,
        caption: parsed.data.caption,
        imageUrl: parsed.data.imageUrl || null,
        videoUrl: parsed.data.videoUrl || null,
        placeId,
        hue: crypto.randomInt(0, 360),
      },
    });
  });

  revalidatePath("/");
  revalidatePath(`/u/${user.handle}`);
  return { success: "Publicación compartida" };
}

/** Pull the code out of a pasted link or a bare code. */
function extractCode(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/\/rate\/([A-Za-z0-9]+)/);
  return (match ? match[1] : trimmed).slice(0, 64);
}

export type TokenPreview =
  | { ok: true; displayName: string; handle: string; score: number }
  | { ok: false; error: string };

/** Who is behind a code? Used by the in-person flow before showing stars. */
export async function previewTokenAction(rawCode: string): Promise<TokenPreview> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Entra a tu cuenta primero" };

  const code = extractCode(rawCode);
  if (!code) return { ok: false, error: "Escribe un código" };

  const token = await prisma.interactionToken.findUnique({
    where: { code },
    include: { issuer: true },
  });

  if (!token) return { ok: false, error: "Ese código no existe" };
  if (token.usedAt) return { ok: false, error: "Ese código ya se usó" };
  if (token.expiresAt.getTime() < Date.now()) return { ok: false, error: "Ese código expiró" };
  if (token.issuerId === me.id) return { ok: false, error: "Ese código es tuyo" };

  // Fail here rather than after the stars: being told "no" at the last step
  // is exactly the kind of small cruelty this app is about, but for a UX bug
  // it is just bad manners.
  const recent = await prisma.rating.findFirst({
    where: {
      raterId: me.id,
      subjectId: token.issuerId,
      createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) },
    },
  });
  if (recent) {
    return { ok: false, error: "Ya calificaste a esta persona este mes" };
  }

  const profile = await loadProfile(token.issuer.handle);

  return {
    ok: true,
    displayName: token.issuer.displayName,
    handle: token.issuer.handle,
    score: profile?.score.score ?? 3.5,
  };
}

/** Issue a code on demand for the in-person flow. Returns the path. */
export async function quickTokenAction(): Promise<{
  ok: boolean;
  code?: string;
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Entra a tu cuenta primero" };

  const profile = await loadProfile(user.handle);
  const tier = profile
    ? resolveTier(profile.score.score, profile.score.sampleSize)
    : resolveTier(3.5, 0);

  const since = new Date(Date.now() - 86_400_000);
  const issuedToday = await prisma.interactionToken.count({
    where: { issuerId: user.id, createdAt: { gte: since } },
  });

  if (issuedToday >= tier.dailyCodes) {
    return { ok: false, error: `Tu nivel permite ${tier.dailyCodes} código(s) al día.` };
  }

  const code = crypto.randomBytes(5).toString("hex");
  await prisma.interactionToken.create({
    data: {
      code,
      issuerId: user.id,
      note: "en persona",
      expiresAt: new Date(Date.now() + 24 * 3_600_000),
    },
  });

  return { ok: true, code: `/rate/${code}` };
}

export type PersonRatingResult =
  | {
      ok: true;
      displayName: string;
      handle: string;
      stars: number;
      newScore: number;
      delta: number;
    }
  | { ok: false; error: string };

/**
 * Rate someone through a code, returning the score movement instead of
 * redirecting, so the flow can show its confirmation step.
 */
export async function submitPersonRating(
  rawCode: string,
  starsInput: number,
): Promise<PersonRatingResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Entra a tu cuenta primero" };

  const code = extractCode(rawCode);
  const stars = Math.round(Number(starsInput));
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return { ok: false, error: "Elige de 1 a 5 estrellas" };
  }

  const token = await prisma.interactionToken.findUnique({
    where: { code },
    include: { issuer: true },
  });

  if (!token) return { ok: false, error: "Ese código no existe" };
  if (token.usedAt) return { ok: false, error: "Ese código ya se usó" };
  if (token.expiresAt.getTime() < Date.now()) return { ok: false, error: "Ese código expiró" };
  if (token.issuerId === me.id) return { ok: false, error: "No puedes calificarte a ti mismo" };

  const recent = await prisma.rating.findFirst({
    where: {
      raterId: me.id,
      subjectId: token.issuerId,
      createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) },
    },
  });
  if (recent) {
    return { ok: false, error: "Ya calificaste a esta persona este mes" };
  }

  const before = (await loadProfile(token.issuer.handle))?.score.score ?? null;

  const reciprocal = await isReciprocalPair(me.id, token.issuerId, stars);
  const raterScore = await raterScoreSnapshot(me.id);

  await prisma.$transaction([
    prisma.rating.create({
      data: {
        raterId: me.id,
        subjectId: token.issuerId,
        stars,
        note: "calificación en persona",
        raterScore,
        weight: raterWeight(raterScore) * (reciprocal ? 0.35 : 1),
        reciprocal,
      },
    }),
    prisma.interactionToken.update({
      where: { id: token.id },
      data: { usedAt: new Date(), usedById: me.id },
    }),
  ]);

  const after = (await loadProfile(token.issuer.handle))?.score.score ?? null;

  revalidatePath(`/u/${token.issuer.handle}`);
  revalidatePath("/alertas");

  return {
    ok: true,
    displayName: token.issuer.displayName,
    handle: token.issuer.handle,
    stars,
    newScore: after ?? 0,
    delta: before !== null && after !== null ? round(after - before, 2) : 0,
  };
}

/** Report a profile. Stored, not auto-actioned. */
export async function reportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const reporter = await getCurrentUser();
  if (!reporter) redirect("/login");

  const handle = String(formData.get("handle") ?? "");
  const reason = String(formData.get("reason") ?? "").slice(0, 120);
  const details = String(formData.get("details") ?? "").slice(0, 1000);

  if (!reason) return { error: "Elige un motivo" };

  const subject = await prisma.user.findUnique({ where: { handle } });
  if (!subject) return { error: "Perfil no encontrado" };
  if (subject.id === reporter.id) return { error: "No puedes reportarte a ti mismo" };

  const already = await prisma.report.findFirst({
    where: { reporterId: reporter.id, subjectId: subject.id, resolved: false },
  });
  if (already) return { success: "Ya tienes un reporte abierto contra este perfil" };

  await prisma.report.create({
    data: { reporterId: reporter.id, subjectId: subject.id, reason, details },
  });

  return { success: "Reporte registrado. Un moderador lo revisará." };
}
