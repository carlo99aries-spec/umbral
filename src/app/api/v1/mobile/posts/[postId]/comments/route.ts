import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mobileCommentSchema } from "@/lib/mobile-post";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ postId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para comentar" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  const parsed = mobileCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Comentario inválido" },
      { status: 400 },
    );
  }

  const { postId } = await params;
  const postExists = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true },
  });
  if (!postExists) {
    return NextResponse.json({ error: "No encontramos esta publicación" }, { status: 404 });
  }

  const comment = await prisma.postComment.create({
    data: { postId, userId: user.id, body: parsed.data.body },
    select: { id: true },
  });

  return NextResponse.json(
    { commentId: comment.id },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
