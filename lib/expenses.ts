import type { z } from "zod";
import { prisma } from "./db";
import { ApiError } from "./api";
import { computeShares, distribute, formatMoney } from "./money";
import { getUsdMxn } from "./fx";
import type { Prisma } from "@prisma/client";
import type { expenseSchema } from "./schemas";

type ExpenseBody = z.infer<typeof expenseSchema>;

export type PreparedExpense = {
  title: string;
  notes: string | null;
  amountCents: number; // MXN
  currency: "MXN" | "USD";
  originalAmountCents: number | null;
  fxRate: number | null;
  date: Date;
  paidById: string;
  splitMode: ExpenseBody["splitMode"];
  shares: { memberId: string; amountCents: number; originalCents: number | null; percentBp: number | null }[];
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

  const date = body.date ?? new Date();
  const currency = body.currency ?? "MXN";
  let amountCents = body.amountCents;
  let fxRate: number | null = null;
  let shares = split.shares.map((s) => ({ ...s, originalCents: null as number | null }));
  if (currency === "USD") {
    // El reparto se valida en dólares y luego se convierte a pesos sin perder centavos.
    fxRate = body.fxRate ?? (await getUsdMxn(date.toISOString().slice(0, 10)))?.rate ?? null;
    if (!fxRate) throw new ApiError(503, "No pudimos consultar el tipo de cambio. Escríbelo a mano.");
    fxRate = Math.round(fxRate * 10000) / 10000;
    amountCents = Math.round(body.amountCents * fxRate);
    const mxn = distribute(amountCents, split.shares.map((s) => s.amountCents));
    shares = split.shares.map((s, i) => ({ ...s, originalCents: s.amountCents, amountCents: mxn[i] }));
  }

  return {
    title: body.title,
    notes: body.notes,
    amountCents,
    currency,
    originalAmountCents: currency === "USD" ? body.amountCents : null,
    fxRate,
    date,
    paidById,
    splitMode: body.splitMode,
    shares,
    receiptIds,
  };
}

// ---------- Historial ----------

type Tx = Prisma.TransactionClient | typeof prisma;
export type LogAction = "created" | "edited" | "paid" | "deleted";

export async function logExpense(
  tx: Tx,
  entry: { eventId: string; expenseId: string | null; expenseTitle: string; actorId: string; action: LogAction; changes: string[] },
) {
  const actor = await tx.member.findUnique({ where: { id: entry.actorId }, select: { name: true } });
  await tx.expenseLog.create({ data: { ...entry, actorName: actor?.name ?? "Alguien" } });
}

export function describeAmount(x: { amountCents: number; currency: string; originalAmountCents: number | null; fxRate: number | null }) {
  if (x.currency === "USD" && x.originalAmountCents != null)
    return `US$${formatMoney(x.originalAmountCents, "USD").replace("USD", "").trim()} (${formatMoney(x.amountCents)} a ${x.fxRate?.toFixed(4)})`;
  return formatMoney(x.amountCents);
}

type Comparable = {
  title: string;
  notes: string | null;
  amountCents: number;
  currency: string;
  originalAmountCents: number | null;
  fxRate: number | null;
  date: Date;
  paidById: string;
  splitMode: string;
  shares: { memberId: string; amountCents: number }[];
};

const MODE: Record<string, string> = { equal: "partes iguales", percent: "porcentaje", amount: "monto" };
const day = (d: Date) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);

/** Frases en español con lo que cambió entre dos versiones de un gasto. */
export function diffExpense(prev: Comparable, next: Comparable, names: Map<string, string>, receiptsBefore: number, receiptsAfter: number): string[] {
  const out: string[] = [];
  const name = (id: string) => names.get(id) ?? "alguien";
  if (prev.title !== next.title) out.push(`Nombre: “${prev.title}” → “${next.title}”`);
  if (prev.amountCents !== next.amountCents || prev.currency !== next.currency || prev.originalAmountCents !== next.originalAmountCents || prev.fxRate !== next.fxRate)
    out.push(`Monto: ${describeAmount(prev)} → ${describeAmount(next)}`);
  if (prev.date.toISOString().slice(0, 10) !== next.date.toISOString().slice(0, 10)) out.push(`Fecha: ${day(prev.date)} → ${day(next.date)}`);
  if (prev.paidById !== next.paidById) out.push(`Quién pagó: ${name(prev.paidById)} → ${name(next.paidById)}`);
  if (prev.splitMode !== next.splitMode) out.push(`Reparto: ${MODE[prev.splitMode] ?? prev.splitMode} → ${MODE[next.splitMode] ?? next.splitMode}`);
  const a = new Map(prev.shares.map((s) => [s.memberId, s.amountCents]));
  const b = new Map(next.shares.map((s) => [s.memberId, s.amountCents]));
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(id);
    const y = b.get(id);
    if (x === y) continue;
    if (x === undefined) out.push(`${name(id)} entra al reparto con ${formatMoney(y!)}`);
    else if (y === undefined) out.push(`${name(id)} sale del reparto (le tocaban ${formatMoney(x)})`);
    else out.push(`A ${name(id)} le toca ${formatMoney(x)} → ${formatMoney(y)}`);
  }
  if ((prev.notes ?? "") !== (next.notes ?? "")) out.push("Notas modificadas");
  if (receiptsBefore !== receiptsAfter) out.push(`Tickets: ${receiptsBefore} → ${receiptsAfter}`);
  return out;
}
