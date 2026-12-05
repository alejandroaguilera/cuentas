import type { ReactNode } from "react";
import { IconAlert, IconCheck } from "./icons";

/** Aviso en línea (errores de formulario, confirmaciones). `<Notice tone="error">…</Notice>` */
export function Notice({ tone = "error", children, className = "" }: { tone?: "error" | "info" | "success"; children: ReactNode; className?: string }) {
  const styles =
    tone === "error"
      ? "bg-contra-soft text-contra"
      : tone === "success"
        ? "bg-favor-soft text-favor"
        : "bg-paper-sunk text-ink-2";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[14px] font-medium leading-snug ${styles} ${className}`}>
      <span className="mt-px text-[18px] shrink-0">{tone === "success" ? <IconCheck /> : <IconAlert />}</span>
      <div>{children}</div>
    </div>
  );
}
