"use client";
import { useState, type ReactNode } from "react";
import { parseMoney } from "@/lib/money";
import { Field } from "./Field";

function toText(cents: number | null) {
  if (cents == null) return "";
  return new Intl.NumberFormat("es-MX", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100);
}

/**
 * Campo de dinero controlado en CENTAVOS.
 *   <MoneyInput label="Monto" value={cents} onChange={setCents} />
 * Acepta "1234.5", "1,234.50", "$80". Formatea al salir del campo. `null` = vacío.
 */
export function MoneyInput({
  value,
  onChange,
  label,
  hint,
  error,
  placeholder = "0",
  currency = "MXN",
  className,
  autoFocus,
  name,
  size = "md",
  trailing,
}: {
  value: number | null;
  onChange: (cents: number | null) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  placeholder?: string;
  currency?: string;
  className?: string;
  autoFocus?: boolean;
  name?: string;
  size?: "md" | "lg";
  /** Control dentro del campo, a la derecha (p. ej. selector de moneda). Sustituye la etiqueta de moneda. */
  trailing?: ReactNode;
}) {
  // Mientras escribe se muestra su texto tal cual; fuera de foco, el valor formateado.
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  // USD lleva "US$" como prefijo; otras monedas, su código a la derecha.
  const usd = currency === "USD";
  const codeSuffix = currency !== "MXN" && !usd;

  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <span
            className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-muted ${size === "lg" ? "text-2xl" : "text-lg"}`}
            aria-hidden
          >
            {currency === "USD" ? "US$" : "$"}
          </span>
          <input
            id={id}
            name={name}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            inputMode="decimal"
            autoComplete="off"
            autoFocus={autoFocus}
            placeholder={placeholder}
            className={`input input-money ${size === "lg" ? `!h-16 !text-[2rem] ${usd ? "!pl-[4.25rem]" : "!pl-10"}` : usd ? "!pl-[3.25rem]" : "!pl-9"} ${trailing ? "!pr-[132px]" : codeSuffix ? "!pr-16" : ""}`}
            value={focused ? text : toText(value)}
            onFocus={() => {
              setText(toText(value));
              setFocused(true);
            }}
            onBlur={() => setFocused(false)}
            onChange={(e) => {
              const t = e.target.value.replace(/[^\d.,]/g, "");
              setText(t);
              if (t.trim() === "") return onChange(null);
              const c = parseMoney(t);
              if (c != null && c >= 0) onChange(c);
            }}
          />
          {trailing ? (
            <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div>
          ) : codeSuffix ? (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold tracking-wider text-muted">{currency}</span>
          ) : null}
        </div>
      )}
    </Field>
  );
}
