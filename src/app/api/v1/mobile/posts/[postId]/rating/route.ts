import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mobileRatingSchema } from "@/lib/mobile-post";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ postId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para calificar" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  const parsed = mobileRatingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Elige entre 1 y 5 estrellas" }, { status: 400 });
  }

  const { postId } = await params;
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { authorId: true },
  });
  if (!post) {
    return NextResponse.json({ error: "No encontramos esta publicación" }, { status: 404 });
  }
  if (post.authorId === user.id) {
    return NextResponse.json({ error: "No puedes calificar tu propia publicación" }, { status: 403 });
  }

  await prisma.postRating.upsert({
    where: { postId_raterId: { postId, raterId: user.id } },
    update: { stars: parsed.data.stars },
    create: { postId, raterId: user.id, stars: parsed.data.stars },
  });

  return NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
