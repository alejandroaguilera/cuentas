import type { MemberBalanceDTO, SplitMode } from "./types";

export function formatMoney(cents: number, currency = "MXN") {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(cents / 100);
}

/** "1,234.50" → 123450. Devuelve null si no es un número válido. */
export function parseMoney(text: string): number | null {
  const n = Number(String(text).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Reparte `total` según `weights` sin perder centavos (método del mayor residuo). */
export function distribute(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out;
}

export type SplitRow = { memberId: string; amountCents?: number; percentBp?: number };
export type SplitResult =
  | { ok: true; shares: { memberId: string; amountCents: number; percentBp: number | null }[] }
  | { ok: false; error: string };

/** Única fuente de verdad del reparto: la usan el formulario (vista previa) y el API (validación). */
export function computeShares(totalCents: number, mode: SplitMode, rows: SplitRow[]): SplitResult {
  if (!Number.isInteger(totalCents) || totalCents <= 0) return { ok: false, error: "El monto debe ser mayor a cero." };
  if (rows.length === 0) return { ok: false, error: "Elige al menos una persona." };
  if (new Set(rows.map((r) => r.memberId)).size !== rows.length) return { ok: false, error: "Hay personas repetidas." };

  if (mode === "equal") {
    const amounts = distribute(totalCents, rows.map(() => 1));
    return { ok: true, shares: rows.map((r, i) => ({ memberId: r.memberId, amountCents: amounts[i], percentBp: null })) };
  }
  if (mode === "percent") {
    const bps = rows.map((r) => r.percentBp ?? 0);
    if (bps.some((b) => !Number.isInteger(b) || b < 0)) return { ok: false, error: "Porcentaje inválido." };
    if (bps.reduce((a, b) => a + b, 0) !== 10000) return { ok: false, error: "Los porcentajes deben sumar 100%." };
    const amounts = distribute(totalCents, bps);
    return { ok: true, shares: rows.map((r, i) => ({ memberId: r.memberId, amountCents: amounts[i], percentBp: bps[i] })) };
  }
  const amounts = rows.map((r) => r.amountCents ?? 0);
  if (amounts.some((a) => !Number.isInteger(a) || a < 0)) return { ok: false, error: "Monto inválido." };
  if (amounts.reduce((a, b) => a + b, 0) !== totalCents) return { ok: false, error: "Los montos deben sumar el total de la cuenta." };
  return { ok: true, shares: rows.map((r, i) => ({ memberId: r.memberId, amountCents: amounts[i], percentBp: null })) };
}

/** Saldos por persona. La parte del propio pagador no cuenta como deuda. */
export function computeBalances(memberIds: string[], expenses: { paidById: string; amountCents: number; shares: { memberId: string; amountCents: number; paidCents: number }[] }[]): MemberBalanceDTO[] {
  const b = new Map<string, MemberBalanceDTO>(
    memberIds.map((id) => [id, { memberId: id, shareCents: 0, paidOutCents: 0, owesCents: 0, owedCents: 0, netCents: 0 }]),
  );
  for (const e of expenses) {
    const payer = b.get(e.paidById);
    if (payer) payer.paidOutCents += e.amountCents;
    for (const s of e.shares) {
      const m = b.get(s.memberId);
      if (m) m.shareCents += s.amountCents;
      if (s.memberId === e.paidById) continue;
      const pending = Math.max(0, s.amountCents - s.paidCents);
      if (m) m.owesCents += pending;
      if (payer) payer.owedCents += pending;
    }
  }
  for (const m of b.values()) m.netCents = m.owedCents - m.owesCents;
  return [...b.values()];
}
