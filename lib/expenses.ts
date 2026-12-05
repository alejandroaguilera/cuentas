import type { z } from "zod";
import { prisma } from "./db";
import { ApiError } from "./api";
import { computeShares } from "./money";
import type { expenseSchema } from "./schemas";

type ExpenseBody = z.infer<typeof expenseSchema>;

export type PreparedExpense = {
  title: string;
  notes: string | null;
  amountCents: number;
  date: Date;
  paidById: string;
  splitMode: ExpenseBody["splitMode"];
  shares: { memberId: string; amountCents: number; percentBp: number | null }[];
  receiptIds: string[];
};

/**
 * Valida un gasto contra el evento: reparto (computeShares es la única validación), que las personas
 * y quien pagó sean del evento, y que los tickets sean imágenes `receipt` del usuario sin gasto
 * (o ya de este mismo gasto al editar).
 */
export async function prepareExpense(
  eventId: string,
  userId: string,
  body: ExpenseBody,
  expenseId: string | null,
  defaultPayerId?: string,
): Promise<PreparedExpense> {
  const members = await prisma.member.findMany({ where: { eventId }, select: { id: true, isOwner: true } });
  const ids = new Set(members.map((m) => m.id));
  const owner = members.find((m) => m.isOwner);

  const paidById = body.paidById ?? defaultPayerId ?? owner?.id;
  if (!paidById || !ids.has(paidById)) throw new ApiError(400, "Quien pagó no está en el evento.");
  if (body.shares.some((s) => !ids.has(s.memberId))) throw new ApiError(400, "Hay personas en el reparto que no están en el evento.");

  const split = computeShares(body.amountCents, body.splitMode, body.shares);
  if (!split.ok) throw new ApiError(400, split.error);

  const receiptIds = [...new Set(body.receiptImageIds ?? [])];
  if (receiptIds.length) {
    const imgs = await prisma.image.findMany({
      where: { id: { in: receiptIds } },
      select: { id: true, ownerId: true, kind: true, expenseId: true },
    });
    const okIds = new Set(
      imgs
        .filter((i) => i.kind === "receipt" && ((i.expenseId === null && i.ownerId === userId) || (expenseId !== null && i.expenseId === expenseId)))
        .map((i) => i.id),
    );
    if (receiptIds.some((id) => !okIds.has(id))) throw new ApiError(400, "Alguna foto del ticket no es válida. Vuelve a subirla.");
  }

  return {
    title: body.title,
    notes: body.notes,
    amountCents: body.amountCents,
    date: body.date ?? new Date(),
    paidById,
    splitMode: body.splitMode,
    shares: split.shares,
    receiptIds,
  };
}
