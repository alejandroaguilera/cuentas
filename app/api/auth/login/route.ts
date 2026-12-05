import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, normalizeEmail, toSessionUser, verifyPassword } from "@/lib/auth";
import { ApiError, handler, readJson } from "@/lib/api";

const schema = z.object({
  email: z.string({ error: "Escribe tu correo." }).max(200).transform(normalizeEmail),
  password: z.string({ error: "Escribe tu contraseña." }).max(200),
});

export const POST = handler(async (req) => {
  const { email, password } = await readJson(req, schema);
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  // Mismo mensaje (y mismo costo de bcrypt) exista o no el correo.
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) throw new ApiError(401, "Correo o contraseña incorrectos.");
  await createSession(user.id);
  return Response.json({ user: toSessionUser(user) });
});
