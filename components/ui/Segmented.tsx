"use client";
import type { ReactNode } from "react";

type Option<T extends string> = { value: T; label: ReactNode; icon?: ReactNode; title?: string };

/**
 * Control segmentado (radio group accesible).
 *   <Segmented value={kind} onChange={setKind} options={[{value:"viaje",label:"Viaje"}, …]} label="Tipo" />
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className = "",
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
  label?: string;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`seg ${className}`}
      onKeyDown={(e) => {
        const i = options.findIndex((o) => o.value === value);
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(options[(i + 1) % options.length].value);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          onChange(options[(i - 1 + options.length) % options.length].value);
        }
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            title={o.title}
            className={`seg-item ${size === "sm" ? "!h-8 !px-3 !text-[13px]" : ""}`}
            onClick={() => onChange(o.value)}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Chip conmutador: `<Chip selected={on} onClick={…}>Ana</Chip>` */
export function Chip({
  selected,
  onClick,
  children,
  className = "",
  icon,
}: {
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <button type="button" className={`chip ${className}`} aria-pressed={!!selected} onClick={onClick}>
      {icon}
      {children}
    </button>
  );
}
