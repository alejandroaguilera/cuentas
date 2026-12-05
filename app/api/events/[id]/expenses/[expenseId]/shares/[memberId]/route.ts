import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, loadEventMember, notFound, readJson } from "@/lib/api";
import { paidSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string; expenseId: string; memberId: string }> };

export const PATCH = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, expenseId, memberId } = await params;
  const me = await loadEventMember(id, user.id);
  const { paidCents } = await readJson(req, paidSchema);
  const share = await prisma.expenseShare.findFirst({
    where: { expenseId, memberId, expense: { eventId: id } },
    select: { id: true, amountCents: true, paidCents: true, paidAt: true, expense: { select: { paidById: true, createdById: true } } },
  });
  if (!share) throw notFound("Esa persona no está en ese gasto.");
  if (!me.isOwner && share.expense.paidById !== me.memberId && share.expense.createdById !== me.memberId)
    throw new ApiError(403, "Solo quien pagó o registró este gasto puede anotar sus pagos.");
  if (share.expense.paidById === memberId) throw new ApiError(400, "La parte de quien pagó ya está saldada.");
  if (paidCents > share.amountCents)
    throw new ApiError(400, "El pago no puede ser mayor a lo que le toca en este gasto.");
  await prisma.expenseShare.update({
    where: { id: share.id },
    data: { paidCents, paidAt: paidCents === 0 ? null : paidCents !== share.paidCents ? new Date() : share.paidAt },
  });
  return detailResponse(id, user.id);
});
