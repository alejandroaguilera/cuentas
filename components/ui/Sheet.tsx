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
  const panel = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Ajuste de estado durante el render (patrón recomendado por React en vez de un efecto).
  if (open && !mounted) setMounted(true);
  if (!open && shown) setShown(false);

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

  // Safari de iPhone (muy marcado en iOS 26): al abrir o cerrar el teclado, los elementos `position: fixed`
  // quedan con los toques desfasados (tocas un control y responde el de abajo). Por eso la hoja NO es fija:
  // vive en el flujo del documento (absoluta, anclada al scroll actual) y se mueve junto con la página
  // cuando iOS la desplaza para mostrar un campo. Tampoco se usa `visualViewport`: en iOS 26 sus medidas
  // no se restablecen al cerrar el teclado.
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    const body = document.body;
    const prev = { root: root.style.overflow, body: body.style.overflow };
    const startY = window.scrollY;
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";

    const typing = () => {
      const a = document.activeElement;
      return a instanceof HTMLElement && a.matches("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select");
    };
    // Mantiene la hoja pegada a la pantalla; mientras se escribe se deja quieta para no pelear con el teclado.
    const anchor = (force = false) => {
      const w = wrap.current;
      const b = backdrop.current;
      if (b) b.style.height = `${Math.max(root.scrollHeight, window.innerHeight)}px`;
      if (w && (force || !typing())) w.style.top = `${window.scrollY}px`;
    };
    anchor(true);
    const onScroll = () => anchor();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onFocusOut = () => {
      clearTimeout(timer);
      timer = setTimeout(() => anchor(), 250);
    };
    const el = panel.current;
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    el?.addEventListener("focusout", onFocusOut);

    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      el?.removeEventListener("focusout", onFocusOut);
      root.style.overflow = prev.root;
      body.style.overflow = prev.body;
      window.scrollTo({ top: startY, behavior: "instant" as ScrollBehavior });
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [mounted]);

  useEffect(() => {
    // No le quita el foco a un campo que ya lo tenga.
    if (shown && !panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
  }, [shown]);

  if (!mounted || typeof document === "undefined") return null;
  const state = shown ? "open" : "closed";
  return createPortal(
    <>
      <div ref={backdrop} className="sheet-backdrop" data-state={state} onClick={onClose} aria-hidden />
      <div ref={wrap} className="sheet-wrap">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`sheet outline-none ${className}`}
        data-state={state}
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
      </div>
    </>,
    document.body,
  );
}
