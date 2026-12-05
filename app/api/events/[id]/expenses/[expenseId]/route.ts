import { prisma } from "@/lib/db";
import { apiUser, detailResponse, handler, loadOwnedEvent, notFound, readJson } from "@/lib/api";
import { prepareExpense } from "@/lib/expenses";
import { expenseSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string; expenseId: string }> };

async function loadExpense(eventId: string, expenseId: string) {
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, eventId },
    select: { id: true, paidById: true, shares: { select: { memberId: true, paidCents: true, paidAt: true } } },
  });
  if (!expense) throw notFound("No encontramos ese gasto.");
  return expense;
}

export const PATCH = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, expenseId } = await params;
  await loadOwnedEvent(id, user.id);
  const prev = await loadExpense(id, expenseId);
  const body = await readJson(req, expenseSchema);
  const x = await prepareExpense(id, user.id, body, expenseId);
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
        date: x.date,
        paidById: x.paidById,
        splitMode: x.splitMode,
        shares: {
          create: x.shares.map((s) => {
            if (s.memberId === x.paidById) {
              return { memberId: s.memberId, amountCents: s.amountCents, percentBp: s.percentBp, paidCents: s.amountCents, paidAt: now };
            }
            const old = prevShares.get(s.memberId);
            // Si antes era quien pagó, su "pago" era automático: no se conserva.
            const kept = old && s.memberId !== prev.paidById ? Math.min(old.paidCents, s.amountCents) : 0;
            return {
              memberId: s.memberId,
              amountCents: s.amountCents,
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
        where: { id: { in: x.receiptIds }, ownerId: user.id, kind: "receipt", OR: [{ expenseId: null }, { expenseId }] },
        data: { expenseId },
      });
    }
  });
  return detailResponse(id, user.id);
});

export const DELETE = handler(async (_req, { params }: Ctx) => {
  const user = await apiUser();
  const { id, expenseId } = await params;
  await loadOwnedEvent(id, user.id);
  await loadExpense(id, expenseId);
  // Partes y tickets se van en cascada.
  await prisma.$transaction([
    prisma.expenseShare.deleteMany({ where: { expenseId } }),
    prisma.expense.delete({ where: { id: expenseId } }),
  ]);
  return detailResponse(id, user.id);
});
