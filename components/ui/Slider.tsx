"use client";
import { useId } from "react";

/** Slider 0–100 con etiqueta y valor. `<Slider label="Intensidad" value={v} onChange={setV} />` */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  disabled,
  format = (v) => `${v}%`,
  className = "",
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  format?: (v: number) => string;
  className?: string;
}) {
  const id = useId();
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div className={`${disabled ? "opacity-45" : ""} ${className}`}>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="field-label !mb-0">
          {label}
        </label>
        <span className="tnum text-[13px] font-semibold text-muted">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        className="range mt-1"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ ["--p" as string]: `${p}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
