import { prisma } from "./db";
import { inviteUrl, sendInvitationEmail } from "./email";

/**
 * Manda (o reenvía) el correo de invitación de cada Member. Nunca lanza.
 * Solo a quien se le envió con éxito se le actualiza `invitedAt`.
 */
export async function sendInvites(memberIds: string[]): Promise<Map<string, boolean>> {
  const result = new Map<string, boolean>();
  if (memberIds.length === 0) return result;
  try {
    const members = await prisma.member.findMany({
      where: { id: { in: memberIds }, isOwner: false },
      select: {
        id: true,
        name: true,
        email: true,
        inviteToken: true,
        event: { select: { name: true, owner: { select: { name: true } } } },
      },
    });
    const sent = await Promise.all(
      members.map(async (m) => {
        const ok = await sendInvitationEmail({
          to: m.email,
          memberName: m.name,
          inviterName: m.event.owner.name,
          eventName: m.event.name,
          url: inviteUrl(m.inviteToken),
        });
        result.set(m.id, ok);
        return ok ? m.id : null;
      }),
    );
    const okIds = sent.filter((x): x is string => x !== null);
    if (okIds.length) await prisma.member.updateMany({ where: { id: { in: okIds } }, data: { invitedAt: new Date() } });
  } catch (err) {
    console.error("[invites] Error al mandar invitaciones:", err);
  }
  return result;
}
