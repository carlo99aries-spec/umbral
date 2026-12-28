import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mobileCreatePostSchema } from "@/lib/mobile-post";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return json({ error: "Inicia sesión para publicar" }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "El cuerpo de la solicitud no es JSON válido" }, 400);
  }

  const parsed = mobileCreatePostSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.errors[0]?.message ?? "La publicación tiene datos inválidos" },
      400,
    );
  }

  const post = await prisma.$transaction(async (tx) => {
    const placeId = parsed.data.place
      ? (
          await tx.place.upsert({
            where: { osmId: parsed.data.place.osmId },
            update: {},
            create: parsed.data.place,
          })
        ).id
      : undefined;

    return tx.post.create({
      data: {
        authorId: user.id,
        caption: parsed.data.caption,
        placeId,
      },
      select: { id: true },
    });
  });

  return json({ postId: post.id }, 201);
}
