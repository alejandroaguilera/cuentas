import type { ReactNode } from "react";

/** Estado vacío con una pila de tarjetas dibujada. */
export function EmptyState({
  title,
  children,
  action,
  className = "",
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center text-center px-6 py-10 ${className}`}>
      <svg width="148" height="104" viewBox="0 0 148 104" aria-hidden className="mb-6 drop-shadow-[0_10px_18px_rgb(60_40_20/0.18)]">
        <g transform="rotate(-9 74 52)">
          <rect x="18" y="20" width="104" height="66" rx="12" fill="#d49a2c" />
          <rect x="18" y="20" width="104" height="66" rx="12" fill="url(#es-sheen)" />
        </g>
        <g transform="rotate(5 74 52)">
          <rect x="24" y="16" width="104" height="66" rx="12" fill="#21606e" />
          <rect x="24" y="16" width="104" height="66" rx="12" fill="url(#es-sheen)" />
        </g>
        <rect x="20" y="22" width="104" height="66" rx="12" fill="#1f3a34" />
        <rect x="20" y="22" width="104" height="66" rx="12" fill="url(#es-sheen)" />
        <rect x="20.5" y="22.5" width="103" height="65" rx="11.5" fill="none" stroke="rgb(255 255 255 / .25)" />
        <rect x="32" y="62" width="46" height="7" rx="3.5" fill="rgb(255 255 255 / .7)" />
        <rect x="32" y="34" width="12" height="12" rx="6" fill="rgb(255 255 255 / .25)" />
        <rect x="96" y="62" width="16" height="7" rx="3.5" fill="rgb(255 255 255 / .35)" />
        <defs>
          <linearGradient id="es-sheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".28" />
            <stop offset=".45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".18" />
          </linearGradient>
        </defs>
      </svg>
      <h3 className="display text-2xl text-ink">{title}</h3>
      {children ? <div className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">{children}</div> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
