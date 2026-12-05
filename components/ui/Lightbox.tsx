"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconChevronLeft, IconChevronRight, IconExternal, IconX } from "./icons";

const DURATION = 320;

/**
 * Visor de imágenes a pantalla completa (tickets). Entra y sale con ease-in-out.
 *   <Lightbox images={urls} index={i} onClose={() => setI(null)} />   // index null = cerrado
 * Flechas del teclado / botones para moverse, Escape o tocar el fondo para cerrar.
 */
export function Lightbox({
  images,
  index,
  onClose,
  label = "Imagen",
}: {
  images: string[];
  index: number | null;
  onClose: () => void;
  label?: string;
}) {
  const open = index != null;
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const [current, setCurrent] = useState(index ?? 0);
  const [lastIndex, setLastIndex] = useState(index);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  if (index !== lastIndex) {
    setLastIndex(index);
    if (index != null) setCurrent(index);
  }
  if (open && !mounted) setMounted(true);
  if (!open && shown) setShown(false);

  useEffect(() => {
    if (open) {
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

  const count = images.length;
  useEffect(() => {
    if (!mounted) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.key === "ArrowRight") setCurrent((c) => (c + 1) % Math.max(1, count));
      else if (e.key === "ArrowLeft") setCurrent((c) => (c - 1 + count) % Math.max(1, count));
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", onKey, true);
    };
  }, [mounted, count]);

  if (!mounted || typeof document === "undefined" || count === 0) return null;
  const src = images[Math.min(current, count - 1)];
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className={`fixed inset-0 z-[95] flex flex-col bg-[rgb(12_9_6/0.9)] backdrop-blur-sm transition-opacity duration-[320ms] ease-[var(--ease-in-out)] ${
        shown ? "opacity-100" : "opacity-0"
      }`}
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(14px,env(safe-area-inset-top))] text-white">
        <span className="tnum text-sm font-semibold opacity-80">{count > 1 ? `${Math.min(current, count - 1) + 1} de ${count}` : label}</span>
        <div className="flex items-center gap-2">
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="grid size-10 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/20"
            aria-label="Abrir original en otra pestaña"
          >
            <IconExternal className="size-5" />
          </a>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/20" aria-label="Cerrar">
            <IconX className="size-5" />
          </button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen del usuario servida por /api/images */}
        <img
          key={src}
          src={src}
          alt={label}
          onClick={(e) => e.stopPropagation()}
          className={`max-h-full max-w-full rounded-[14px] object-contain shadow-[0_20px_60px_rgb(0_0_0/0.5)] transition-transform duration-[320ms] ease-[var(--ease-in-out)] ${
            shown ? "scale-100" : "scale-95"
          }`}
        />
        {count > 1 ? (
          <>
            <button
              type="button"
              aria-label="Anterior"
              onClick={(e) => {
                e.stopPropagation();
                setCurrent((c) => (c - 1 + count) % count);
              }}
              className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/14 text-white ring-1 ring-white/20 backdrop-blur"
            >
              <IconChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Siguiente"
              onClick={(e) => {
                e.stopPropagation();
                setCurrent((c) => (c + 1) % count);
              }}
              className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/14 text-white ring-1 ring-white/20 backdrop-blur"
            >
              <IconChevronRight className="size-5" />
            </button>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
