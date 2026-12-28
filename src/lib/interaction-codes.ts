import crypto from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "./db";
import { isReciprocalPair, loadProfile, raterScoreSnapshot } from "./profile";
import { raterWeight, resolveTier, round } from "./reputation";

const DAY_MS = 86_400_000;
const CODE_LIFETIME_MS = 24 * 3_600_000;

export function extractInteractionCode(raw: string): string {
  const match = raw.trim().match(/\/rate\/([A-Za-z0-9]+)/);
  return (match ? match[1] : raw.trim()).slice(0, 64);
}

export async function issueInteractionCode(
  user: Pick<User, "id" | "handle">,
  note = "en persona",
): Promise<{ ok: true; code: string; expiresAt: Date } | { ok: false; error: string }> {
  const profile = await loadProfile(user.handle);
  const tier = profile
    ? resolveTier(profile.score.score, profile.score.sampleSize)
    : resolveTier(3.5, 0);
  const now = new Date();
  const issuedToday = await prisma.interactionToken.count({
    where: { issuerId: user.id, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
  });

  if (issuedToday >= tier.dailyCodes) {
    return { ok: false, error: `Tu nivel permite ${tier.dailyCodes} código(s) al día.` };
  }

  const code = crypto.randomBytes(5).toString("hex");
  const expiresAt = new Date(now.getTime() + CODE_LIFETIME_MS);
  await prisma.interactionToken.create({
    data: { code, issuerId: user.id, note, expiresAt },
  });

  return { ok: true, code, expiresAt };
}

export type InteractionCodePreview =
  | {
      ok: true;
      displayName: string;
      handle: string;
      score: number;
      avatarHue: number;
      avatarUrl: string | null;
    }
  | { ok: false; error: string };

export async function previewInteractionCode(
  raterId: string,
  rawCode: string,
): Promise<InteractionCodePreview> {
  const code = extractInteractionCode(rawCode);
  if (!code) return { ok: false, error: "Escribe un código" };

  const token = await prisma.interactionToken.findUnique({
    where: { code },
    include: { issuer: true },
  });
  if (!token) return { ok: false, error: "Ese código no existe" };
  if (token.usedAt) return { ok: false, error: "Ese código ya se usó" };
  if (token.expiresAt.getTime() < Date.now()) return { ok: false, error: "Ese código expiró" };
  if (token.issuerId === raterId) return { ok: false, error: "Ese código es tuyo" };

  const recent = await prisma.rating.findFirst({
    where: {
      raterId,
      subjectId: token.issuerId,
      createdAt: { gte: new Date(Date.now() - 30 * DAY_MS) },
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
    avatarHue: token.issuer.avatarHue,
    avatarUrl: token.issuer.avatarUrl,
  };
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

export async function submitInteractionRating(
  raterId: string,
  rawCode: string,
  starsInput: number,
  note = "calificación en persona",
): Promise<PersonRatingResult> {
  const code = extractInteractionCode(rawCode);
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
  if (token.issuerId === raterId) return { ok: false, error: "No puedes calificarte a ti mismo" };

  const recent = await prisma.rating.findFirst({
    where: {
      raterId,
      subjectId: token.issuerId,
      createdAt: { gte: new Date(Date.now() - 30 * DAY_MS) },
    },
  });
  if (recent) {
    return { ok: false, error: "Ya calificaste a esta persona este mes" };
  }

  const before = (await loadProfile(token.issuer.handle))?.score.score ?? null;
  const [reciprocal, raterScore] = await Promise.all([
    isReciprocalPair(raterId, token.issuerId, stars),
    raterScoreSnapshot(raterId),
  ]);
  const now = new Date();

  const transactionResult = await prisma.$transaction(async (tx) => {
    const recentRating = await tx.rating.findFirst({
      where: {
        raterId,
        subjectId: token.issuerId,
        createdAt: { gte: new Date(now.getTime() - 30 * DAY_MS) },
      },
      select: { id: true },
    });
    if (recentRating) return { ok: false as const, error: "Ya calificaste a esta persona este mes" };

    const claimed = await tx.interactionToken.updateMany({
      where: { id: token.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now, usedById: raterId },
    });
    if (claimed.count !== 1) {
      return { ok: false as const, error: "Este código ya se usó o expiró" };
    }

    await tx.rating.create({
      data: {
        raterId,
        subjectId: token.issuerId,
        stars,
        note,
        raterScore,
        weight: raterWeight(raterScore) * (reciprocal ? 0.35 : 1),
        reciprocal,
      },
    });
    return { ok: true as const };
  });

  if (!transactionResult.ok) return transactionResult;

  const after = (await loadProfile(token.issuer.handle))?.score.score ?? null;
  return {
    ok: true,
    displayName: token.issuer.displayName,
    handle: token.issuer.handle,
    stars,
    newScore: after ?? 0,
    delta: before !== null && after !== null ? round(after - before, 2) : 0,
  };
}
