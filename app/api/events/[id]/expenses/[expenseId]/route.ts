import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, loadEventMember, notFound, readJson } from "@/lib/api";
import { describeAmount, diffExpense, logExpense, prepareExpense } from "@/lib/expenses";
import { expenseSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string; expenseId: string }> };

async function loadExpense(eventId: string, expenseId: string) {
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, eventId },
    select: {
      id: true,
      title: true,
      notes: true,
      amountCents: true,
      currency: true,
      originalAmountCents: true,
      fxRate: true,
      date: true,
      splitMode: true,
      paidById: true,
      createdById: true,
      shares: { select: { memberId: true, amountCents: true, paidCents: true, paidAt: true } },
      _count: { select: { receipts: true } },
    },
  });
  if (!expense) throw notFound("No encontramos ese gasto.");
  return expense;
}

function assertCanManage(me: { isOwner: boolean; memberId: string }, expense: { createdById: string | null; paidById: string }) {
  if (!me.isOwner && expense.createdById !== me.memberId && expense.paidById !== me.memberId)
    throw new ApiError(403, "Solo quien registró o pagó este gasto, o quien creó el evento, puede cambiarlo.");
}

export const PATCH = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, expenseId } = await params;
  const me = await loadEventMember(id, user.id);
  const prev = await loadExpense(id, expenseId);
  assertCanManage(me, prev);
  const body = await readJson(req, expenseSchema);
  // Sin paidById explícito se conserva quien ya había pagado.
  const x = await prepareExpense(id, user.id, body, expenseId, prev.paidById);
  const prevShares = new Map(prev.shares.map((s) => [s.memberId, s]));
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.expenseShare.deleteMany({ where: { expenseId } });
    await tx.expense.update({
      where: { id: expenseId },
      data: {
        title: x.title,
        notes: x.notes,
        amountCents: x.amountCents,
        currency: x.currency,
        originalAmountCents: x.originalAmountCents,
        fxRate: x.fxRate,
        date: x.date,
        paidById: x.paidById,
        splitMode: x.splitMode,
        shares: {
          create: x.shares.map((s) => {
            if (s.memberId === x.paidById) {
              return { memberId: s.memberId, amountCents: s.amountCents, originalCents: s.originalCents, percentBp: s.percentBp, paidCents: s.amountCents, paidAt: now };
            }
            const old = prevShares.get(s.memberId);
            // Si antes era quien pagó, su "pago" era automático: no se conserva.
            const kept = old && s.memberId !== prev.paidById ? Math.min(old.paidCents, s.amountCents) : 0;
            return {
              memberId: s.memberId,
              amountCents: s.amountCents,
              originalCents: s.originalCents,
              percentBp: s.percentBp,
              paidCents: kept,
              paidAt: kept > 0 ? (old?.paidAt ?? now) : null,
            };
          }),
        },
      },
    });
    // Tickets: los que ya no están se borran; los nuevos se ligan.
    await tx.image.deleteMany({ where: { expenseId, id: { notIn: x.receiptIds } } });
    if (x.receiptIds.length) {
      await tx.image.updateMany({
        where: { id: { in: x.receiptIds }, kind: "receipt", OR: [{ expenseId: null, ownerId: user.id }, { expenseId }] },
        data: { expenseId },
      });
    }
    const members = await tx.member.findMany({ where: { eventId: id }, select: { id: true, name: true } });
    const changes = diffExpense(prev, x, new Map(members.map((m) => [m.id, m.name])), prev._count.receipts, x.receiptIds.length);
    if (changes.length)
      await logExpense(tx, { eventId: id, expenseId, expenseTitle: x.title, actorId: me.memberId, action: "edited", changes });
  });
  return detailResponse(id, user.id);
});

export const DELETE = handler(async (_req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, expenseId } = await params;
  const me = await loadEventMember(id, user.id);
  const prev = await loadExpense(id, expenseId);
  assertCanManage(me, prev);
  // Partes y tickets se van en cascada; el historial se conserva (expenseId queda en null).
  await prisma.$transaction(async (tx) => {
    await logExpense(tx, { eventId: id, expenseId, expenseTitle: prev.title, actorId: me.memberId, action: "deleted", changes: [describeAmount(prev)] });
    await tx.expenseShare.deleteMany({ where: { expenseId } });
    await tx.expense.delete({ where: { id: expenseId } });
  });
  return detailResponse(id, user.id);
});
