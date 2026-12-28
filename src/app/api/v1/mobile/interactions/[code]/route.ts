import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { previewInteractionCode } from "@/lib/interaction-codes";
import { mobileInteractionCodeSchema } from "@/lib/mobile-post";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Inicia sesión para continuar" },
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

  const preview = await previewInteractionCode(user.id, code);
  if (!preview.ok) {
    return NextResponse.json(
      { error: preview.error },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(preview, {
    headers: { "Cache-Control": "no-store" },
  });
}
