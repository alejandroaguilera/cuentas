import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword, toSessionUser } from "@/lib/auth";
import { ApiError, handler, readJson } from "@/lib/api";
import { emailSchema, nameSchema, passwordSchema } from "@/lib/schemas";

const schema = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema });

export const POST = handler(async (req) => {
  const { name, email, password } = await readJson(req, schema);
  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) throw new ApiError(409, "Ya hay una cuenta con ese correo. Inicia sesión.");
  const passwordHash = await hashPassword(password);
  // Registrarse por fuera NO liga invitaciones pendientes: el token del correo es la única prueba.
  const user = await prisma.user
    .create({ data: { name, email, passwordHash }, select: { id: true, name: true, email: true } })
    .catch((err: unknown) => {
      if ((err as { code?: string }).code === "P2002") throw new ApiError(409, "Ya hay una cuenta con ese correo. Inicia sesión.");
      throw err;
    });
  await createSession(user.id);
  return Response.json({ user: toSessionUser(user) }, { status: 201 });
});
