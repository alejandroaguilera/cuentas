import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, loadOwnedEvent, notFound } from "@/lib/api";

type Ctx = { params: Promise<{ id: string; memberId: string }> };

export const DELETE = handler(async (_req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, memberId } = await params;
  await loadOwnedEvent(id, user.id);
  const member = await prisma.member.findFirst({
    where: { id: memberId, eventId: id },
    select: { isOwner: true, _count: { select: { shares: true, paid: true } } },
  });
  if (!member) throw notFound("Esa persona no está en el evento.");
  if (member.isOwner) throw new ApiError(409, "No puedes quitar al creador del evento.");
  if (member._count.shares > 0 || member._count.paid > 0)
    throw new ApiError(409, "Esta persona tiene gastos asignados. Quítala de esos gastos antes de sacarla del evento.");
  try {
    await prisma.member.delete({ where: { id: memberId } });
  } catch (err) {
    // Alguien le asignó un gasto justo ahora (FK Restrict).
    if ((err as { code?: string }).code === "P2003") throw new ApiError(409, "Esta persona tiene gastos asignados.");
    throw err;
  }
  return detailResponse(id, user.id);
});
