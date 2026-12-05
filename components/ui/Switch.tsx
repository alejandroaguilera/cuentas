"use client";

/** Interruptor accesible. `<Switch checked={on} onChange={setOn} label="Degradado" />` */
export function Switch({
  checked,
  onChange,
  label,
  className = "",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2.5 text-[13px] font-semibold text-ink-2 ${className}`}
    >
      <span
        className={`relative h-[26px] w-[44px] rounded-full transition-colors duration-300 ease-[var(--ease-in-out)] shadow-[inset_0_1px_2px_rgb(40_30_15/0.18)] ${checked ? "bg-ink" : "bg-paper-sunk"}`}
      >
        <span
          className={`absolute top-[3px] left-[3px] size-5 rounded-full bg-surface shadow-[0_1px_3px_rgb(30_20_10/0.3)] transition-transform duration-300 ease-[var(--ease-in-out)] ${checked ? "translate-x-[18px]" : ""}`}
        />
      </span>
      {label}
    </button>
  );
}
