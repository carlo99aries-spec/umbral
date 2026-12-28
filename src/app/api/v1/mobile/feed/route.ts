import { NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { loadFeed } from "@/lib/feed";

export async function GET() {
  const user = await getCurrentUser();
  const posts = await loadFeed(user?.id ?? null);

  return NextResponse.json(
    {
      user: user ? toPublicUser(user) : null,
      posts,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
