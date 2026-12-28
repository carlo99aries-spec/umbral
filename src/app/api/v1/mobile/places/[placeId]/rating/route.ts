import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mobileRatingSchema } from "@/lib/mobile-post";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ placeId: string }> },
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

  const { placeId } = await params;
  const place = await prisma.place.findUnique({
    where: { id: placeId },
    select: { id: true },
  });
  if (!place) {
    return NextResponse.json({ error: "No encontramos este lugar" }, { status: 404 });
  }

  await prisma.placeRating.upsert({
    where: { placeId_raterId: { placeId, raterId: user.id } },
    update: { stars: parsed.data.stars },
    create: { placeId, raterId: user.id, stars: parsed.data.stars },
  });

  return NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
