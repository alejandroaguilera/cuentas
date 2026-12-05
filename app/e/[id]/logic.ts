// Cálculos de presentación del evento (cliente). El reparto se valida SOLO con computeShares de lib/money.
import { computeBalances } from "@/lib/money";
import type { EventDetailDTO, ExpenseDTO } from "@/lib/types";

/** Lo que falta cobrar de un gasto (la parte de quien pagó no cuenta). */
export function pendingOf(x: Pick<ExpenseDTO, "paidById" | "shares">) {
  return x.shares.reduce((a, s) => (s.memberId === x.paidById ? a : a + Math.max(0, s.amountCents - s.paidCents)), 0);
}

export type Debt = { from: string; to: string; cents: number };

/**
 * Quién le debe a quién: deudas por pareja (deudor → quien pagó), compensadas entre los dos.
 * Ordenadas de mayor a menor.
 */
export function pairDebts(expenses: ExpenseDTO[]): Debt[] {
  const m = new Map<string, number>();
  for (const x of expenses) {
    for (const s of x.shares) {
      if (s.memberId === x.paidById) continue;
      const p = Math.max(0, s.amountCents - s.paidCents);
      if (!p) continue;
      const k = `${s.memberId}\u0000${x.paidById}`;
      m.set(k, (m.get(k) ?? 0) + p);
    }
  }
  const out: Debt[] = [];
  const seen = new Set<string>();
  for (const [k, v] of m) {
    const [a, b] = k.split("\u0000");
    const pair = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (seen.has(pair)) continue;
    seen.add(pair);
    const back = m.get(`${b}\u0000${a}`) ?? 0;
    const net = v - back;
    if (net > 0) out.push({ from: a, to: b, cents: net });
    else if (net < 0) out.push({ from: b, to: a, cents: -net });
  }
  return out.sort((x, y) => y.cents - x.cents);
}

/** Recalcula saldos y totales después de un cambio local (actualización optimista). */
export function recompute(e: EventDetailDTO): EventDetailDTO {
  const balances = computeBalances(
    e.membersFull.map((m) => m.id),
    e.expenses,
  );
  const mine = balances.find((b) => b.memberId === e.myMemberId);
  return {
    ...e,
    balances,
    totalCents: e.expenses.reduce((a, x) => a + x.amountCents, 0),
    myNetCents: mine?.netCents ?? 0,
  };
}

export function withPaid(e: EventDetailDTO, expenseId: string, memberId: string, paidCents: number): EventDetailDTO {
  return recompute({
    ...e,
    expenses: e.expenses.map((x) =>
      x.id !== expenseId ? x : { ...x, shares: x.shares.map((s) => (s.memberId === memberId ? { ...s, paidCents } : s)) },
    ),
  });
}

// ---- Fechas de gastos (se guardan como fecha de calendario a medianoche UTC) ----

const DAY_FMT = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const SHORT_FMT = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-05" a partir de un ISO, leído en UTC. */
export const isoDay = (iso: string) => iso.slice(0, 10);

/** Hoy en la zona del usuario como "YYYY-MM-DD". */
export function todayLocal() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(day: string) {
  const today = todayLocal();
  if (day === today) return "Hoy";
  if (day === addDays(today, -1)) return "Ayer";
  const s = DAY_FMT.format(new Date(`${day}T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function shortDate(iso: string) {
  return SHORT_FMT.format(new Date(`${isoDay(iso)}T00:00:00Z`)).replace(".", "");
}

/** Parte un ISO de fecha en día y mes corto (para el talón de la tarjeta de gasto). */
export function stub(iso: string) {
  const d = new Date(`${isoDay(iso)}T00:00:00Z`);
  const month = new Intl.DateTimeFormat("es-MX", { month: "short", timeZone: "UTC" }).format(d).replace(".", "");
  return { day: d.getUTCDate(), month };
}

/** "33.33" / "33,5" → puntos base (3333 / 3350). null si no es número válido. */
export function parsePercent(text: string): number | null {
  const t = text.replace(",", ".").replace(/[%\s]/g, "");
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function percentText(bp: number) {
  return (bp / 100).toFixed(2).replace(/\.?0+$/, "");
}
