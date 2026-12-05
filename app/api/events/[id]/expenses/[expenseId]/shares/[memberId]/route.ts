import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, loadEventMember, notFound, readJson } from "@/lib/api";
import { paidSchema } from "@/lib/schemas";
import { logExpense } from "@/lib/expenses";
import { formatMoney } from "@/lib/money";

type Ctx = { params: Promise<{ id: string; expenseId: string; memberId: string }> };

export const PATCH = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, expenseId, memberId } = await params;
  const me = await loadEventMember(id, user.id);
  const { paidCents } = await readJson(req, paidSchema);
  const share = await prisma.expenseShare.findFirst({
    where: { expenseId, memberId, expense: { eventId: id } },
    select: { id: true, amountCents: true, paidCents: true, paidAt: true, member: { select: { name: true } }, expense: { select: { title: true, paidById: true, createdById: true } } },
  });
  if (!share) throw notFound("Esa persona no está en ese gasto.");
  if (!me.isOwner && share.expense.paidById !== me.memberId && share.expense.createdById !== me.memberId)
    throw new ApiError(403, "Solo quien pagó o registró este gasto puede anotar sus pagos.");
  if (share.expense.paidById === memberId) throw new ApiError(400, "La parte de quien pagó ya está saldada.");
  if (paidCents > share.amountCents)
    throw new ApiError(400, "El pago no puede ser mayor a lo que le toca en este gasto.");
  if (paidCents !== share.paidCents) {
    await prisma.$transaction(async (tx) => {
      await tx.expenseShare.update({ where: { id: share.id }, data: { paidCents, paidAt: paidCents === 0 ? null : new Date() } });
      await logExpense(tx, {
        eventId: id,
        expenseId,
        expenseTitle: share.expense.title,
        actorId: me.memberId,
        action: "paid",
        changes: [`${share.member.name}: pagado ${formatMoney(share.paidCents)} → ${formatMoney(paidCents)} de ${formatMoney(share.amountCents)}`],
      });
    });
  }
  return detailResponse(id, user.id);
});
