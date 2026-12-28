import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { issueInteractionCode } from "@/lib/interaction-codes";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Inicia sesión para compartir un código NFC" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const issued = await issueInteractionCode(user, "NFC en persona");
  if (!issued.ok) {
    return NextResponse.json(
      { error: issued.error },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { code: issued.code, expiresAt: issued.expiresAt },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
