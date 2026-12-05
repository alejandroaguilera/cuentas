import { prisma } from "@/lib/db";
import { ApiError, apiUser, handler, loadOwnedEvent, notFound } from "@/lib/api";
import { inviteUrl } from "@/lib/email";
import { sendInvites } from "@/lib/invites";

type Ctx = { params: Promise<{ id: string; memberId: string }> };

const COOLDOWN_MS = 60_000;

export const POST = handler(async (_req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, memberId } = await params;
  await loadOwnedEvent(id, user.id);
  const member = await prisma.member.findFirst({
    where: { id: memberId, eventId: id },
    select: { id: true, isOwner: true, inviteToken: true, invitedAt: true },
  });
  if (!member) throw notFound("Esa persona no está en el evento.");
  if (member.isOwner) throw new ApiError(400, "No puedes invitarte a ti mismo.");
  if (member.invitedAt && Date.now() - member.invitedAt.getTime() < COOLDOWN_MS)
    throw new ApiError(429, "Acabamos de mandarle el correo. Espera un minuto antes de reenviarlo.");
  const result = await sendInvites([member.id]);
  return Response.json({ sent: result.get(member.id) === true, inviteUrl: inviteUrl(member.inviteToken) });
});
