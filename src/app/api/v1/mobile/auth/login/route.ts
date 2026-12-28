import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, normalizeHandle, toPublicUser, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Escribe tu usuario o correo").max(254),
  password: z.string().min(1, "Escribe tu contraseña").max(200),
});

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "El cuerpo de la solicitud no es JSON válido" }, 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: parsed.error.errors[0]?.message ?? "Datos inválidos" }, 400);
  }

  const identifier = parsed.data.identifier;
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: identifier.toLowerCase() },
        { handle: normalizeHandle(identifier) },
      ],
    },
  });

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return json({ error: "Usuario o contraseña incorrectos" }, 401);
  }
  if (user.suspended) {
    return json({ error: "Esta cuenta está suspendida" }, 403);
  }

  await createSession(user.id, request.headers.get("user-agent") ?? "Umbral Android");
  return json({ user: toPublicUser(user) });
}
