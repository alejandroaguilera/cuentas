// Tipo de cambio USD → MXN. Fuente principal: Frankfurter (tasas de referencia del BCE, con histórico por fecha).
// Respaldo: open.er-api.com (solo la tasa más reciente).

export type FxQuote = { rate: number; date: string; source: string };

const cache = new Map<string, { at: number; quote: FxQuote }>();
const HOUR = 3600_000;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

/** MXN por 1 USD para el día dado (YYYY-MM-DD) o el más reciente. Devuelve null si ninguna fuente responde. */
export async function getUsdMxn(day?: string | null): Promise<FxQuote | null> {
  const today = new Date().toISOString().slice(0, 10);
  const key = day && /^\d{4}-\d{2}-\d{2}$/.test(day) && day < today ? day : "latest";
  const hit = cache.get(key);
  // Las tasas históricas no cambian; la más reciente se refresca cada hora.
  if (hit && (key !== "latest" || Date.now() - hit.at < HOUR)) return hit.quote;

  let quote: FxQuote | null = null;
  try {
    const j = (await getJson(`https://api.frankfurter.dev/v1/${key}?base=USD&symbols=MXN`)) as { date?: string; rates?: { MXN?: number } };
    if (typeof j.rates?.MXN === "number" && j.rates.MXN > 0) quote = { rate: j.rates.MXN, date: j.date ?? today, source: "Frankfurter (BCE)" };
  } catch (err) {
    console.warn("[fx] frankfurter falló:", (err as Error).message);
  }
  if (!quote) {
    try {
      const j = (await getJson("https://open.er-api.com/v6/latest/USD")) as { rates?: { MXN?: number } };
      if (typeof j.rates?.MXN === "number" && j.rates.MXN > 0) quote = { rate: j.rates.MXN, date: today, source: "open.er-api.com" };
    } catch (err) {
      console.warn("[fx] er-api falló:", (err as Error).message);
    }
  }
  if (quote) cache.set(key, { at: Date.now(), quote });
  return quote ?? hit?.quote ?? null;
}
