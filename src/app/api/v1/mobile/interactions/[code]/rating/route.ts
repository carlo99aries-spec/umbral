import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { submitInteractionRating } from "@/lib/interaction-codes";
import { mobileInteractionCodeSchema, mobileRatingSchema } from "@/lib/mobile-post";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Inicia sesión para calificar" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { code } = await params;
  if (!mobileInteractionCodeSchema.safeParse(code).success) {
    return NextResponse.json(
      { error: "El código NFC no es válido" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es JSON válido" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = mobileRatingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Elige entre 1 y 5 estrellas" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await submitInteractionRating(user.id, code, parsed.data.stars);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
