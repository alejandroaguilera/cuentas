"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "./ui/Avatar";
import { IconLogout } from "./ui/icons";
import { useToast } from "./ui/Toast";

/** Botón de avatar con menú: nombre, correo y "Cerrar sesión". */
export function UserMenu({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function logout() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      router.replace("/entrar");
      router.refresh();
    } catch {
      setBusy(false);
      toast("No se pudo cerrar la sesión. Intenta de nuevo.", { tone: "error" });
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Tu cuenta"
        onClick={() => setOpen((o) => !o)}
        className="rounded-full transition-transform duration-200 ease-[var(--ease-in-out)] active:scale-95"
      >
        <Avatar name={name} size={40} />
      </button>
      <div
        role="menu"
        className={`absolute right-0 top-[calc(100%+10px)] z-40 w-64 origin-top-right rounded-[20px] bg-surface p-2 shadow-ui-lg ring-1 ring-line transition-[opacity,transform] duration-300 ease-[var(--ease-in-out)] ${
          open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        }`}
      >
        <div className="flex items-center gap-3 px-3 py-3">
          <Avatar name={name} size={36} />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold text-ink">{name}</div>
            <div className="truncate text-[13px] text-muted">{email}</div>
          </div>
        </div>
        <div className="my-1 h-px bg-line" />
        <button
          type="button"
          role="menuitem"
          tabIndex={open ? 0 : -1}
          onClick={logout}
          disabled={busy}
          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-[15px] font-medium text-ink-2 transition-colors hover:bg-paper-sunk disabled:opacity-50"
        >
          <IconLogout className="size-5" />
          {busy ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </div>
    </div>
  );
}
