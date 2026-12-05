"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TextField } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function InviteForm({
  token,
  email,
  memberName,
  accountExists,
  sessionEmail,
}: {
  token: string;
  email: string;
  memberName: string;
  accountExists: boolean;
  sessionEmail: string | null;
}) {
  const router = useRouter();
  const sameSession = sessionEmail === email;
  const [name, setName] = useState(memberName);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = sameSession ? {} : accountExists ? { password } : { password, name: name.trim() || undefined };
      const res = await fetch(`/api/invitations/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.eventId) throw new Error(data?.error || "No pudimos aceptar la invitación.");
      router.replace(`/e/${data.eventId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {sameSession ? (
        <Notice tone="info">Ya tienes sesión como {email}.</Notice>
      ) : (
        <>
          {sessionEmail ? (
            <Notice tone="info">
              Tienes sesión como {sessionEmail}, pero esta invitación es para {email}. Al continuar entrarás con esa cuenta.
            </Notice>
          ) : null}
          <TextField label="Correo" value={email} readOnly disabled />
          {!accountExists ? (
            <TextField label="Tu nombre" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          ) : null}
          <TextField
            label={accountExists ? "Tu contraseña" : "Crea una contraseña"}
            type="password"
            autoComplete={accountExists ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={accountExists ? undefined : "Mínimo 8 caracteres."}
            autoFocus
          />
        </>
      )}
      {error ? <Notice>{error}</Notice> : null}
      <Button type="submit" size="lg" block loading={busy} className="!mt-6">
        {sameSession ? "Unirme al evento" : accountExists ? "Entrar y unirme" : "Crear cuenta y unirme"}
      </Button>
    </form>
  );
}
