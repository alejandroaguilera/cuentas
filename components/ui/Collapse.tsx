import type { ReactNode } from "react";

/**
 * Contenido que se despliega/pliega con ease-in-out (anima la altura real con grid 0fr → 1fr).
 *   <Collapse open={open}>…detalle…</Collapse>
 * El contenido sigue montado mientras está cerrado; móntalo tú de forma perezosa si pesa.
 */
export function Collapse({ open, children, className = "", id }: { open: boolean; children: ReactNode; className?: string; id?: string }) {
  return (
    <div
      id={id}
      className={`grid transition-[grid-template-rows] duration-[440ms] ease-[var(--ease-in-out)] ${className}`}
      style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
    >
      <div
        className={`min-h-0 overflow-hidden transition-[opacity,transform] duration-[440ms] ease-[var(--ease-in-out)] ${
          open ? "translate-y-0 opacity-100" : "-translate-y-1.5 opacity-0"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
