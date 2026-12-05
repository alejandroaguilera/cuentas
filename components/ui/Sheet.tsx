"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconX } from "./icons";

const DURATION = 420;

/**
 * true solo con mouse/trackpad. En pantallas táctiles no se debe enfocar un campo al abrir la hoja:
 * iOS intenta mostrar el teclado mientras la hoja aún sube y los toques quedan desfasados.
 */
export function canAutoFocus() {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/**
 * Hoja modal: sube desde abajo en celular (bottom sheet) y aparece centrada en escritorio.
 * Animación ease-in-out al abrir y al cerrar (se mantiene montada mientras sale).
 *   <Sheet open={open} onClose={() => setOpen(false)} title="Nuevo gasto" footer={<Button block>Guardar</Button>}>
 *     …contenido…
 *   </Sheet>
 * Cierra con Escape, tocando el fondo o el botón ×. Bloquea el scroll de la página.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  /** Barra fija abajo (botones). */
  footer?: ReactNode;
  className?: string;
}) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  // Ya terminó de subir: se le quita el transform (ver nota de iOS abajo).
  const [settled, setSettled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Ajuste de estado durante el render (patrón recomendado por React en vez de un efecto).
  if (open && !mounted) setMounted(true);
  if (!open && shown) setShown(false);
  if (!open && settled) setSettled(false);

  useEffect(() => {
    if (open) {
      // Dos frames: primero pinta cerrado, luego anima a abierto.
      let r2 = 0;
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(r1);
        cancelAnimationFrame(r2);
      };
    }
    const t = setTimeout(() => setMounted(false), DURATION);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setSettled(true), DURATION + 40);
    return () => clearTimeout(t);
  }, [shown]);

  // Safari de iPhone: con el teclado abierto, una hoja fija con `transform` y la página desplazable detrás
  // deja los toques desfasados (tocas un campo y responde el de abajo). Tres defensas:
  //  1. bloqueo real del scroll de fondo (body fijo; `overflow: hidden` no basta en iOS),
  //  2. la hoja sigue al viewport visible (se encoge y sube con el teclado en vez de quedar debajo),
  //  3. al terminar la animación la hoja queda sin `transform`.
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    const body = document.body;
    const prevOverflow = root.style.overflow;
    const prevBody = { position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width };
    const scrollY = window.scrollY;
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";

    const vv = window.visualViewport;
    const sync = () => {
      const el = panel.current;
      if (!vv || !el) return;
      el.style.setProperty("--vv-height", `${vv.height}px`);
      el.style.setProperty("--vv-bottom", `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`);
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== el && el.contains(active)) active.scrollIntoView({ block: "nearest" });
    };
    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      root.style.overflow = prevOverflow;
      Object.assign(body.style, prevBody);
      window.scrollTo({ top: scrollY, behavior: "instant" as ScrollBehavior });
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [mounted]);

  useEffect(() => {
    // No le quita el foco a un campo que ya lo tenga.
    if (shown && !panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
  }, [shown]);

  if (!mounted || typeof document === "undefined") return null;
  const state = shown ? "open" : "closed";
  const settledAttr = settled && shown ? "" : undefined;
  return createPortal(
    <>
      <div className="sheet-backdrop" data-state={state} onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`sheet outline-none ${className}`}
        data-state={state}
        data-settled={settledAttr}
      >
        <div className="sheet-grip sm:hidden" aria-hidden />
        {title ? (
          <div className="flex items-start gap-3 px-5 pt-4 pb-3 sm:px-7 sm:pt-6">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="display text-[1.6rem] leading-tight text-ink">
                {title}
              </h2>
              {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
            </div>
            <button type="button" className="icon-btn -mr-1 shrink-0" onClick={onClose} aria-label="Cerrar">
              <IconX className="size-5" />
            </button>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-7">{children}</div>
        {footer ? <div className="border-t border-line px-5 py-4 sm:px-7">{footer}</div> : null}
      </div>
    </>,
    document.body,
  );
}
