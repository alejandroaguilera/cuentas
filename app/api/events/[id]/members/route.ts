import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, loadOwnedEvent, newInviteToken, readJson } from "@/lib/api";
import { sendInvites } from "@/lib/invites";
import { memberInputSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id } = await params;
  await loadOwnedEvent(id, user.id);
  const { name, email } = await readJson(req, memberInputSchema);

  const [dupe, count, existingUser] = await Promise.all([
    prisma.member.findUnique({ where: { eventId_email: { eventId: id, email } }, select: { id: true } }),
    prisma.member.count({ where: { eventId: id } }),
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
  ]);
  if (dupe) throw new ApiError(409, "Esa persona ya está en el evento.");
  if (count >= 51) throw new ApiError(400, "Máximo 50 personas por evento.");

  let memberId: string;
  try {
    const m = await prisma.member.create({
      data: { eventId: id, name, email, userId: existingUser?.id ?? null, inviteToken: newInviteToken() },
      select: { id: true },
    });
    memberId = m.id;
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") throw new ApiError(409, "Esa persona ya está en el evento.");
    throw err;
  }
  await sendInvites([memberId]);
  return detailResponse(id, user.id, 201);
});
