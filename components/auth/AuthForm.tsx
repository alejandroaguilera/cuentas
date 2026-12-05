"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TextField } from "../ui/Field";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";

/** Formulario de entrar / crear cuenta. `next` ya viene saneado desde el servidor. */
export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login" ? { email, password } : { name, email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Algo salió mal. Intenta de nuevo.");
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal.");
      setBusy(false);
    }
  }

  const q = next !== "/" ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {mode === "register" ? (
        <TextField label="¿Cómo te llamas?" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" required />
      ) : null}
      <TextField
        label="Correo"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="tu@correo.com"
        required
      />
      <TextField
        label="Contraseña"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={mode === "register" ? "Mínimo 8 caracteres." : undefined}
        required
      />
      {error ? <Notice>{error}</Notice> : null}
      <Button type="submit" size="lg" block loading={busy} className="!mt-6">
        {mode === "login" ? "Entrar" : "Crear mi cuenta"}
      </Button>
      <p className="pt-2 text-center text-[14px] text-muted">
        {mode === "login" ? (
          <>
            ¿Primera vez?{" "}
            <Link href={`/registro${q}`} className="font-semibold text-ink underline decoration-line-strong underline-offset-4">
              Crea tu cuenta
            </Link>
          </>
        ) : (
          <>
            ¿Ya tienes cuenta?{" "}
            <Link href={`/entrar${q}`} className="font-semibold text-ink underline decoration-line-strong underline-offset-4">
              Entra
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
