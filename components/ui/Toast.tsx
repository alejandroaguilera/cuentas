"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { IconAlert, IconCheck } from "./icons";

type Tone = "error" | "success" | "info";
type Item = { id: number; text: string; tone: Tone; state: "enter" | "open" | "leave" };

const Ctx = createContext<(text: string, opts?: { tone?: Tone; ms?: number }) => void>(() => {});

/**
 * Avisos flotantes. Ya está montado en app/layout.tsx.
 *   const toast = useToast();
 *   toast("No se pudo guardar", { tone: "error" });
 */
export function useToast() {
  return useContext(Ctx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);

  const push = useCallback((text: string, opts?: { tone?: Tone; ms?: number }) => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-2), { id, text, tone: opts?.tone ?? "info", state: "enter" }]);
    requestAnimationFrame(() => requestAnimationFrame(() => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, state: "open" } : x)))));
    setTimeout(() => {
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, state: "leave" } : x)));
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 340);
    }, opts?.ms ?? 3800);
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {items.map((t) => (
          <ToastView key={t.id} item={t} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastView({ item }: { item: Item }) {
  return (
    <div className="toast" data-state={item.state === "open" ? "open" : "closed"} role={item.tone === "error" ? "alert" : "status"}>
      <span className={`mt-0.5 text-[18px] ${item.tone === "error" ? "text-[#ff9b80]" : item.tone === "success" ? "text-[#7fe0ad]" : "opacity-70"}`}>
        {item.tone === "success" ? <IconCheck /> : <IconAlert />}
      </span>
      <span>{item.text}</span>
    </div>
  );
}
