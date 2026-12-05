import { balanceTone } from "@/lib/cardStyle";

type Props = {
  cents: number;
  currency?: string;
  /** Centavos: "auto" los oculta si son .00. */
  showCents?: "auto" | "always" | "never";
  /** Sin composición tipográfica (símbolo y centavos al mismo tamaño). Útil en texto corrido. */
  plain?: boolean;
  /** Muestra valor absoluto (el signo lo da el texto, p. ej. "debes"). */
  abs?: boolean;
  /** Colorea según el signo: verde a favor, rojo en contra. */
  toned?: boolean;
  className?: string;
};

/**
 * Cantidad de dinero compuesta: "$" chico arriba, entero grande, centavos chicos. Cifras tabulares.
 *   <Money cents={123450} />                 → $1,234.50
 *   <Money cents={-5000} abs toned />        → $50 en rojo
 * Usa la fuente del contenedor: ponle `font-display` para cifras protagonistas.
 */
export function Money({ cents, currency = "MXN", showCents = "auto", plain, abs, toned, className = "" }: Props) {
  const value = (abs ? Math.abs(cents) : cents) / 100;
  const withCents = showCents === "always" || (showCents === "auto" && Math.round(Math.abs(cents)) % 100 !== 0);
  const fmt = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: withCents ? 2 : 0,
    maximumFractionDigits: withCents ? 2 : 0,
  });
  const parts = fmt.formatToParts(value);
  let sign = "";
  let sym = "";
  let int = "";
  let frac = "";
  for (const p of parts) {
    if (p.type === "minusSign") sign = "−";
    else if (p.type === "currency") sym = p.value;
    else if (p.type === "integer" || p.type === "group") int += p.value;
    else if (p.type === "decimal" || p.type === "fraction") frac += p.value;
  }
  const tone = toned ? balanceTone(cents) : null;
  const color = tone === "favor" ? "text-favor" : tone === "contra" ? "text-contra" : "";
  return (
    <span className={`money ${color} ${className}`} data-plain={plain ? "" : undefined} aria-label={fmt.format(value)}>
      {sign ? <span aria-hidden>{sign}</span> : null}
      <span className="money-sym" aria-hidden>{sym}</span>
      <span aria-hidden>{int}</span>
      {frac ? <span className="money-cents" aria-hidden>{frac}</span> : null}
      {currency !== "MXN" ? <span className="money-code" aria-hidden>{currency}</span> : null}
    </span>
  );
}
