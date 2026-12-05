import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, loadEventMember, readJson } from "@/lib/api";
import { describeAmount, logExpense, prepareExpense } from "@/lib/expenses";
import { expenseSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id } = await params;
  const me = await loadEventMember(id, user.id);
  if (me.status !== "open" && !me.isOwner) throw new ApiError(403, "Este evento ya está cerrado.");
  const body = await readJson(req, expenseSchema);
  const x = await prepareExpense(id, user.id, body, null, me.memberId);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        eventId: id,
        title: x.title,
        notes: x.notes,
        amountCents: x.amountCents,
        currency: x.currency,
        originalAmountCents: x.originalAmountCents,
        fxRate: x.fxRate,
        date: x.date,
        paidById: x.paidById,
        createdById: me.memberId,
        splitMode: x.splitMode,
        shares: {
          create: x.shares.map((s) => {
            const isPayer = s.memberId === x.paidById;
            return {
              memberId: s.memberId,
              amountCents: s.amountCents,
              originalCents: s.originalCents,
              percentBp: s.percentBp,
              // La parte del propio pagador nace saldada.
              paidCents: isPayer ? s.amountCents : 0,
              paidAt: isPayer ? now : null,
            };
          }),
        },
      },
      select: { id: true },
    });
    const changes = [describeAmount(x)];
    if (x.paidById !== me.memberId) {
      const payer = await tx.member.findUnique({ where: { id: x.paidById }, select: { name: true } });
      changes.push(`A nombre de ${payer?.name ?? "otra persona"}`);
    }
    await logExpense(tx, { eventId: id, expenseId: expense.id, expenseTitle: x.title, actorId: me.memberId, action: "created", changes });
    if (x.receiptIds.length) {
      const { count } = await tx.image.updateMany({
        where: { id: { in: x.receiptIds }, ownerId: user.id, kind: "receipt", expenseId: null },
        data: { expenseId: expense.id },
      });
      if (count !== x.receiptIds.length) throw new ApiError(409, "Alguna foto del ticket ya se usó en otro gasto. Vuelve a subirla.");
    }
  });
  return detailResponse(id, user.id, 201);
});
