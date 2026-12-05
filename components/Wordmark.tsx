import Link from "next/link";

/** Logotipo: dos tarjetas encimadas + "Cuentas" en Fraunces. */
export function Wordmark({ href = "/", className = "" }: { href?: string | null; className?: string }) {
  const inner = (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="30" height="24" viewBox="0 0 30 24" aria-hidden>
        <rect x="7" y="1.5" width="21" height="14" rx="3.5" fill="#d49a2c" transform="rotate(8 17 8)" />
        <rect x="2" y="7" width="21" height="14" rx="3.5" fill="#1f3a34" />
        <rect x="2.5" y="7.5" width="20" height="13" rx="3" fill="none" stroke="rgb(255 255 255 / .28)" />
        <rect x="6" y="15.5" width="8" height="2.2" rx="1.1" fill="rgb(255 255 255 / .75)" />
      </svg>
      <span className="display text-[22px] font-[600] leading-none tracking-[-0.03em] text-ink">Cuentas</span>
    </span>
  );
  return href ? (
    <Link href={href} aria-label="Cuentas, inicio" className="rounded-lg">
      {inner}
    </Link>
  ) : (
    inner
  );
}
