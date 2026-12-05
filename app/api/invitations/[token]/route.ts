import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { ApiError, handler, notFound, readJson } from "@/lib/api";
import { getInvitation } from "@/lib/data";
import { nameSchema } from "@/lib/schemas";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth";

type Ctx = { params: Promise<{ token: string }> };

export const GET = handler(async (_req, { params }: Ctx) => {
  const { token } = await params;
  const inv = await getInvitation(token);
  if (!inv) throw notFound("Esta invitación no existe o ya no es válida.");
  return Response.json(inv, { headers: { "Cache-Control": "no-store" } });
});

const schema = z.object({
  password: z.string({ error: "Escribe una contraseña." }).max(200).optional(),
  name: nameSchema.optional(),
});

export const POST = handler(async (req, { params }: Ctx) => {
  const { token } = await params;
  const { password, name } = await readJson(req, schema);
  const member = token.length <= 200 ? await prisma.member.findUnique({ where: { inviteToken: token } }) : null;
  if (!member || member.isOwner) throw notFound("Esta invitación no existe o ya no es válida.");

  const link = async (userId: string) => {
    await prisma.member.update({
      where: { id: member.id },
      data: { userId, joinedAt: member.joinedAt ?? new Date() },
    });
    return Response.json({ eventId: member.eventId });
  };

  // 1) Ya tiene sesión con ese mismo correo: se liga directo.
  const session = await getSessionUser();
  if (session && session.email === member.email) return link(session.id);

  const existing = await prisma.user.findUnique({ where: { email: member.email } });
  if (existing) {
    // 2) Ya hay cuenta con ese correo: pide su contraseña.
    if (!password) throw new ApiError(400, "Escribe tu contraseña.");
    if (!(await verifyPassword(password, existing.passwordHash))) throw new ApiError(401, "La contraseña no es correcta.");
    await createSession(existing.id);
    return link(existing.id);
  }

  // 3) No hay cuenta: crea una con el correo de la invitación (el token prueba que el correo es suyo).
  if (!password || password.length < MIN_PASSWORD_LENGTH)
    throw new ApiError(400, `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  const passwordHash = await hashPassword(password);
  let userId: string;
  try {
    const user = await prisma.user.create({ data: { email: member.email, name: name ?? member.name, passwordHash } });
    userId = user.id;
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") throw new ApiError(409, "Ya hay una cuenta con ese correo. Recarga la página.");
    throw err;
  }
  await createSession(userId);
  return link(userId);
});
