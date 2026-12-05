"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CardStyle, EventDetailDTO, EventInput, EventKind } from "@/lib/types";
import { DEFAULT_CARD_STYLE } from "@/lib/types";
import { KIND_LABELS } from "@/lib/cardStyle";
import { CardCustomizer } from "@/components/CardCustomizer";
import { Button } from "@/components/ui/Button";
import { TextArea, TextField } from "@/components/ui/Field";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Segmented } from "@/components/ui/Segmented";
import { Notice } from "@/components/ui/Notice";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { IconBack, IconPlus, IconX, KindIcon } from "@/components/ui/icons";

type Person = { key: number; name: string; email: string };
const KINDS: EventKind[] = ["viaje", "salida", "comida", "otro"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Block({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">{title}</h2>
      {children}
    </section>
  );
}

export function NewEventForm() {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<EventKind>("viaje");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [address, setAddress] = useState("");
  const [budget, setBudget] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [people, setPeople] = useState<Person[]>([{ key: 1, name: "", email: "" }]);
  const [style, setStyle] = useState<CardStyle>({ ...DEFAULT_CARD_STYLE });
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const onBusy = useCallback((b: boolean) => setUploading(b), []);

  const filled = people.filter((p) => p.name.trim() || p.email.trim());
  const personErrors = new Map<number, string>();
  for (const p of filled) {
    if (!p.name.trim()) personErrors.set(p.key, "Falta el nombre.");
    else if (!EMAIL_RE.test(p.email.trim())) personErrors.set(p.key, "Revisa el correo.");
  }
  const nameError = touched && !name.trim() ? "Ponle nombre a tu evento." : null;
  const dateError = startsAt && endsAt && endsAt < startsAt ? "El fin no puede ser antes del inicio." : null;

  const update = (key: number, patch: Partial<Person>) => setPeople((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (!name.trim()) return setError("Ponle nombre a tu evento.");
    if (dateError) return setError(dateError);
    if (personErrors.size) return setError("Revisa los datos de las personas.");
    const body: EventInput = {
      name: name.trim(),
      kind,
      description: description.trim() || null,
      startsAt: startsAt || null,
      endsAt: endsAt || null,
      placeName: placeName.trim() || null,
      address: address.trim() || null,
      budgetCents: budget && budget > 0 ? budget : null,
      cardStyle: style,
      members: filled.map((p) => ({ name: p.name.trim(), email: p.email.trim() })),
    };
    setBusy(true);
    try {
      const res = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as Partial<EventDetailDTO> & { error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || "No se pudo crear el evento.");
      toast("¡Listo! Tu evento ya existe.", { tone: "success" });
      router.push(`/e/${data.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo crear el evento.";
      setError(msg);
      toast(msg, { tone: "error" });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-5xl flex-1 px-4 pb-36 sm:px-8">
      <header className="flex items-center gap-3 pt-[max(16px,env(safe-area-inset-top))] pb-2 sm:pt-7">
        <Link href="/" className="icon-btn" aria-label="Volver">
          <IconBack className="size-5" />
        </Link>
        <h1 className="display text-[26px] sm:text-[32px]">Nuevo evento</h1>
      </header>

      <div className="mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Block title="Lo básico" className="lg:col-start-1">
          <div className="space-y-5">
            <TextField
              label="Nombre"
              placeholder="Ej. Tulum con las primas"
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched(true)}
              error={nameError}
              autoFocus
            />
            <div>
              <span className="field-label">Tipo</span>
              <Segmented
                label="Tipo de evento"
                className="w-full"
                value={kind}
                onChange={setKind}
                options={KINDS.map((k) => ({ value: k, label: KIND_LABELS[k], icon: <KindIcon kind={k} className="size-4" /> }))}
              />
            </div>
          </div>
        </Block>

        <Block title="Tu tarjeta" className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <CardCustomizer
            value={style}
            onChange={setStyle}
            onBusyChange={onBusy}
            preview={{
              name: name.trim() || "Tu próximo plan",
              kind,
              startsAt: startsAt ? new Date(startsAt).toISOString() : null,
              endsAt: endsAt ? new Date(endsAt).toISOString() : null,
              placeName: placeName.trim() || null,
              totalCents: 0,
              myNetCents: 0,
              members: [{ id: "yo", name: "Tú" }, ...filled.filter((p) => p.name.trim()).map((p) => ({ id: String(p.key), name: p.name }))],
            }}
          />
        </Block>

        <Block title="Cuándo y dónde" className="lg:col-start-1">
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Inicio" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
              <TextField label="Fin" type="date" value={endsAt} min={startsAt || undefined} onChange={(e) => setEndsAt(e.target.value)} error={dateError} />
            </div>
            <TextField label="Lugar" placeholder="Ej. Tulum, Quintana Roo" value={placeName} onChange={(e) => setPlaceName(e.target.value)} />
            <TextField
              label="Dirección"
              placeholder="Calle, número, colonia… (opcional)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              hint="Sirve para ubicarlo en el mapa."
            />
            <MoneyInput label="Presupuesto (opcional)" value={budget} onChange={setBudget} hint="Te avisamos cuánto queda conforme registras gastos." />
            <TextArea label="Notas (opcional)" rows={3} placeholder="Lo que todos deberían saber" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </Block>

        <Block title="Quiénes van" className="lg:col-start-1">
          <p className="-mt-2 mb-4 text-[14px] leading-relaxed text-muted">
            Tú ya estás incluido. Les mandamos un correo para que vean los gastos; también puedes agregarlos después.
          </p>
          <ul className="space-y-3">
            {people.map((p, i) => {
              const err = personErrors.get(p.key);
              return (
                <li key={p.key} className="rounded-[20px] bg-surface p-3 shadow-ui-sm ring-1 ring-line">
                  <div className="flex items-start gap-3">
                    <div className="pt-1.5">
                      <Avatar name={p.name.trim() || "?"} size={36} />
                    </div>
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                      <input
                        className="input !h-11"
                        placeholder="Nombre"
                        aria-label={`Nombre de la persona ${i + 1}`}
                        autoComplete="off"
                        value={p.name}
                        onChange={(e) => update(p.key, { name: e.target.value })}
                      />
                      <input
                        className="input !h-11"
                        placeholder="correo@ejemplo.com"
                        aria-label={`Correo de la persona ${i + 1}`}
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        autoComplete="off"
                        value={p.email}
                        aria-invalid={!!err && touched}
                        onChange={(e) => update(p.key, { email: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      className="mt-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-paper-sunk hover:text-ink"
                      aria-label="Quitar persona"
                      onClick={() => setPeople((ps) => (ps.length === 1 ? [{ key: Date.now(), name: "", email: "" }] : ps.filter((x) => x.key !== p.key)))}
                    >
                      <IconX className="size-4" />
                    </button>
                  </div>
                  {err && touched ? <p className="field-error pl-12">{err}</p> : null}
                </li>
              );
            })}
          </ul>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            icon={<IconPlus />}
            onClick={() => setPeople((ps) => [...ps, { key: Date.now(), name: "", email: "" }])}
          >
            Agregar persona
          </Button>
        </Block>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-8">
          <div className="hidden min-w-0 flex-1 sm:block">{error ? <Notice className="!py-2">{error}</Notice> : null}</div>
          <div className="flex-1 sm:hidden">{error ? <p className="field-error !mt-0 line-clamp-2">{error}</p> : null}</div>
          <Button type="submit" size="lg" loading={busy} disabled={uploading} className="shrink-0 sm:min-w-56">
            {uploading ? "Subiendo imagen…" : "Crear evento"}
          </Button>
        </div>
      </div>
    </form>
  );
}
