"use client";
import { useEffect, useRef, useState } from "react";
import type { EventDetailDTO, ExpenseDTO, ExpenseInput, SplitMode } from "@/lib/types";
import { computeShares, distribute, type SplitRow } from "@/lib/money";
import { imageUrl } from "@/lib/cardStyle";
import { uploadImage } from "@/components/CardCustomizer";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { TextArea, TextField } from "@/components/ui/Field";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Money } from "@/components/ui/Money";
import { Segmented } from "@/components/ui/Segmented";
import { Avatar } from "@/components/ui/Avatar";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { IconCamera, IconCheck, IconX } from "@/components/ui/icons";
import { errorText, request } from "./client";
import { isoDay, parsePercent, percentText, todayLocal } from "./logic";

type Receipt = { key: string; id: string | null; src: string; local: boolean; uploading: boolean };

const MODES: { value: SplitMode; label: string }[] = [
  { value: "equal", label: "Iguales" },
  { value: "percent", label: "Porcentaje" },
  { value: "amount", label: "Monto" },
];
const MAX_RECEIPTS = 10;

/**
 * Hoja para crear o editar un gasto. Monta una instancia nueva por apertura (usa `key`),
 * así el estado inicial sale limpio del gasto o de los defaults.
 */
export function ExpenseSheet({
  open,
  onClose,
  event,
  expense,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  event: EventDetailDTO;
  expense: ExpenseDTO | null;
  onSaved: (dto: EventDetailDTO, created: boolean) => void;
}) {
  const toast = useToast();
  const members = event.membersFull;
  const ownerId = members.find((m) => m.isOwner)?.id ?? event.myMemberId;

  const [amount, setAmount] = useState<number | null>(expense?.amountCents ?? null);
  const [title, setTitle] = useState(expense?.title ?? "");
  const [date, setDate] = useState(expense ? isoDay(expense.date) : todayLocal());
  const [paidById, setPaidById] = useState(expense?.paidById ?? ownerId);
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [showNotes, setShowNotes] = useState(!!expense?.notes);
  const [mode, setMode] = useState<SplitMode>(expense?.splitMode ?? "equal");
  const [included, setIncluded] = useState<Set<string>>(() => new Set(expense ? expense.shares.map((s) => s.memberId) : members.map((m) => m.id)));
  const [pct, setPct] = useState<Record<string, string>>(() =>
    Object.fromEntries((expense?.shares ?? []).filter((s) => s.percentBp != null).map((s) => [s.memberId, percentText(s.percentBp!)])),
  );
  const [amt, setAmt] = useState<Record<string, number | null>>(() =>
    expense?.splitMode === "amount" ? Object.fromEntries(expense.shares.map((s) => [s.memberId, s.amountCents])) : {},
  );
  const [receipts, setReceipts] = useState<Receipt[]>(() =>
    (expense?.receiptImageIds ?? []).map((id) => ({ key: id, id, src: imageUrl(id), local: false, uploading: false })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const blobs = useRef<string[]>([]);

  useEffect(() => {
    const list = blobs.current;
    return () => list.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const total = amount ?? 0;
  const chosen = members.filter((m) => included.has(m.id));
  const rows: SplitRow[] = chosen.map((m) => ({
    memberId: m.id,
    percentBp: parsePercent(pct[m.id] ?? "") ?? 0,
    amountCents: amt[m.id] ?? 0,
  }));
  const split = computeShares(total, mode, rows);
  const shareOf = new Map(split.ok ? split.shares.map((s) => [s.memberId, s.amountCents]) : []);

  // Vista previa aunque todavía no cuadre.
  const previewOf = (id: string): number | null => {
    if (split.ok) return shareOf.get(id) ?? 0;
    if (!included.has(id) || total <= 0) return null;
    if (mode === "percent") return Math.round((total * (parsePercent(pct[id] ?? "") ?? 0)) / 10000);
    if (mode === "amount") return amt[id] ?? 0;
    return null;
  };

  const sumBp = rows.reduce((a, r) => a + (r.percentBp ?? 0), 0);
  const sumAmt = rows.reduce((a, r) => a + (r.amountCents ?? 0), 0);
  const uploading = receipts.some((r) => r.uploading);

  /** Montos actuales por persona (para precargar al cambiar de modo). */
  function currentAmounts(): number[] {
    if (split.ok) return chosen.map((m) => shareOf.get(m.id) ?? 0);
    if (mode === "amount") return chosen.map((m) => amt[m.id] ?? 0);
    if (mode === "percent" && total > 0) {
      const bps = chosen.map((m) => parsePercent(pct[m.id] ?? "") ?? 0);
      if (bps.some((b) => b > 0)) return distribute(total, bps);
    }
    return total > 0 ? distribute(total, chosen.map(() => 1)) : chosen.map(() => 0);
  }

  function changeMode(next: SplitMode) {
    if (next === mode) return;
    const amounts = currentAmounts();
    if (next === "percent") {
      const base = amounts.some((a) => a > 0) ? amounts : chosen.map(() => 1);
      const bps = distribute(10000, base);
      setPct((p) => ({ ...p, ...Object.fromEntries(chosen.map((m, i) => [m.id, percentText(bps[i])])) }));
    } else if (next === "amount") {
      setAmt((p) => ({ ...p, ...Object.fromEntries(chosen.map((m, i) => [m.id, total > 0 ? amounts[i] : null])) }));
    }
    setMode(next);
  }

  function evenOut() {
    if (mode === "percent") {
      const bps = distribute(10000, chosen.map(() => 1));
      setPct((p) => ({ ...p, ...Object.fromEntries(chosen.map((m, i) => [m.id, percentText(bps[i])])) }));
    } else if (mode === "amount" && total > 0) {
      const a = distribute(total, chosen.map(() => 1));
      setAmt((p) => ({ ...p, ...Object.fromEntries(chosen.map((m, i) => [m.id, a[i]])) }));
    }
  }

  function toggle(id: string) {
    setIncluded((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_RECEIPTS - receipts.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > list.length) toast(`Máximo ${MAX_RECEIPTS} fotos por gasto.`, { tone: "error" });
    const items = list.map((f) => {
      const src = URL.createObjectURL(f);
      blobs.current.push(src);
      return { file: f, item: { key: src, id: null, src, local: true, uploading: true } as Receipt };
    });
    setReceipts((r) => [...r, ...items.map((x) => x.item)]);
    if (fileRef.current) fileRef.current.value = "";
    await Promise.all(
      items.map(async ({ file, item }) => {
        try {
          const id = await uploadImage(file, "receipt");
          setReceipts((r) => r.map((x) => (x.key === item.key ? { ...x, id, uploading: false } : x)));
        } catch (e) {
          setReceipts((r) => r.filter((x) => x.key !== item.key));
          toast(errorText(e, "No se pudo subir la foto."), { tone: "error" });
        }
      }),
    );
  }

  const titleError = tried && !title.trim() ? "¿En qué se gastó? Pon el lugar o la actividad." : null;
  const amountError = tried && total <= 0 ? "Escribe el monto total." : null;
  const canSave = !!title.trim() && total > 0 && split.ok && !uploading && !busy;

  async function save() {
    setTried(true);
    setError(null);
    if (!title.trim() || total <= 0) return;
    if (!split.ok) return setError(split.error);
    if (uploading) return;
    const body: ExpenseInput = {
      title: title.trim(),
      notes: notes.trim() || null,
      amountCents: total,
      date,
      paidById,
      splitMode: mode,
      shares: rows.map((r) =>
        mode === "percent"
          ? { memberId: r.memberId, percentBp: r.percentBp }
          : mode === "amount"
            ? { memberId: r.memberId, amountCents: r.amountCents }
            : { memberId: r.memberId },
      ),
      receiptImageIds: receipts.map((r) => r.id).filter((x): x is string => !!x),
    };
    setBusy(true);
    try {
      const dto = expense
        ? await request<EventDetailDTO>(`/api/events/${event.id}/expenses/${expense.id}`, "PATCH", body)
        : await request<EventDetailDTO>(`/api/events/${event.id}/expenses`, "POST", body);
      onSaved(dto, !expense);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  // Indicador de cuadre
  let balanceNote: React.ReactNode = null;
  if (mode !== "equal" && chosen.length > 0) {
    if (mode === "percent") {
      const diff = 10000 - sumBp;
      balanceNote =
        diff === 0 ? (
          <span className="text-favor">Suma 100%. Cuadra.</span>
        ) : diff > 0 ? (
          <span className="text-contra">Falta {percentText(diff)}% por repartir</span>
        ) : (
          <span className="text-contra">Te pasaste por {percentText(-diff)}%</span>
        );
    } else {
      const diff = total - sumAmt;
      balanceNote =
        total <= 0 ? (
          <span className="text-muted">Primero escribe el monto total.</span>
        ) : diff === 0 ? (
          <span className="text-favor">Suma el total. Cuadra.</span>
        ) : diff > 0 ? (
          <span className="text-contra">
            Faltan <Money cents={diff} plain showCents="always" /> por repartir
          </span>
        ) : (
          <span className="text-contra">
            Sobran <Money cents={-diff} plain showCents="always" />
          </span>
        );
    }
  }
  const balanced = mode === "equal" ? chosen.length > 0 : split.ok;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={expense ? "Editar gasto" : "Nuevo gasto"}
      footer={
        <div className="flex items-center gap-3">
          {error ? <p className="field-error !mt-0 min-w-0 flex-1 line-clamp-2">{error}</p> : <span className="flex-1" />}
          <Button size="lg" onClick={save} loading={busy} disabled={!canSave && tried} className="min-w-40 shrink-0">
            {uploading ? "Subiendo foto…" : expense ? "Guardar" : "Registrar"}
          </Button>
        </div>
      }
    >
      <form
        className="space-y-6 pt-1"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <MoneyInput label="¿Cuánto fue en total?" size="lg" value={amount} onChange={setAmount} autoFocus={!expense} error={amountError} />
        <TextField
          label="Lugar o actividad"
          placeholder="Ej. Cena en El Fogón"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          error={titleError}
          enterKeyHint="done"
        />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
          <TextField label="Fecha" type="date" value={date} onChange={(e) => setDate(e.target.value || todayLocal())} />
          <div className="min-w-0">
            <span className="field-label">¿Quién pagó?</span>
            <div role="group" aria-label="¿Quién pagó?" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-0.5 [scrollbar-width:none]">
              {members.map((m) => {
                const on = m.id === paidById;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaidById(m.id)}
                    className="chip shrink-0 !pl-1"
                    aria-pressed={on}
                  >
                    <Avatar name={m.name} size={26} />
                    {m.id === event.myMemberId ? "Yo" : m.name.split(/\s+/)[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="field-label !mb-0">¿Entre quiénes?</span>
            <button
              type="button"
              className="text-[13px] font-semibold text-ink-2 underline decoration-line-strong underline-offset-4"
              onClick={() => setIncluded(included.size === members.length ? new Set([paidById]) : new Set(members.map((m) => m.id)))}
            >
              {included.size === members.length ? "Solo quien pagó" : "Todos"}
            </button>
          </div>
          <Segmented label="Cómo se reparte" className="w-full" value={mode} onChange={changeMode} options={MODES} />

          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[18px] bg-surface ring-1 ring-line">
            {members.map((m) => {
              const on = included.has(m.id);
              const preview = previewOf(m.id);
              return (
                <li key={m.id} className={`flex min-h-[60px] items-center gap-3 px-3 py-2 transition-opacity duration-300 ${on ? "" : "opacity-55"}`}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`Incluir a ${m.name}`}
                    onClick={() => toggle(m.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-[8px] transition-colors duration-200 ${
                        on ? "bg-ink text-paper" : "bg-paper-sunk shadow-[inset_0_0_0_1.5px_var(--line-strong)]"
                      }`}
                    >
                      {on ? <IconCheck className="size-4" strokeWidth={2.6} /> : null}
                    </span>
                    <Avatar name={m.name} size={30} />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold text-ink">
                        {m.name}
                        {m.id === event.myMemberId ? <span className="font-normal text-muted"> (tú)</span> : null}
                      </span>
                      {mode === "percent" && on && preview != null ? (
                        <span className="tnum block text-[12.5px] text-muted">
                          le toca <Money cents={preview} plain />
                        </span>
                      ) : null}
                    </span>
                  </button>

                  {on && mode === "equal" ? (
                    <span className="display tnum shrink-0 text-[17px]">{preview != null ? <Money cents={preview} showCents="always" /> : "—"}</span>
                  ) : null}
                  {on && mode === "percent" ? (
                    <label className="relative w-[92px] shrink-0">
                      <span className="sr-only">Porcentaje de {m.name}</span>
                      <input
                        className="input input-money !h-11 !pr-8 text-right !text-[17px]"
                        inputMode="decimal"
                        placeholder="0"
                        value={pct[m.id] ?? ""}
                        onChange={(e) => setPct((p) => ({ ...p, [m.id]: e.target.value.replace(/[^\d.,]/g, "") }))}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[15px] text-muted">%</span>
                    </label>
                  ) : null}
                  {on && mode === "amount" ? (
                    <MoneyInput
                      className="w-[128px] shrink-0 [&_.input]:!h-11 [&_.input]:text-right [&_.input]:!text-[17px]"
                      value={amt[m.id] ?? null}
                      onChange={(c) => setAmt((p) => ({ ...p, [m.id]: c }))}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="mt-2.5 flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] font-semibold" aria-live="polite">
            {chosen.length === 0 ? (
              <span className="text-contra">Elige al menos una persona.</span>
            ) : mode === "equal" ? (
              <span className="text-muted">
                {chosen.length === 1 ? "Todo para una persona" : `Partes iguales entre ${chosen.length}`}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  {balanced ? <IconCheck className="size-4 text-favor" strokeWidth={2.4} /> : null}
                  {balanceNote}
                </span>
                {!balanced && (mode === "percent" || total > 0) ? (
                  <button type="button" onClick={evenOut} className="text-ink-2 underline decoration-line-strong underline-offset-4">
                    Repartir parejo
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        <div>
          <span className="field-label">Fotos del ticket</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => addFiles(e.target.files)}
          />
          <div className="flex flex-wrap gap-2.5">
            {receipts.map((r) => (
              <div key={r.key} className="relative size-[76px] overflow-hidden rounded-[14px] bg-paper-sunk shadow-ui-sm ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- ticket del usuario */}
                <img src={r.src} alt="Ticket" className={`size-full object-cover transition-opacity duration-300 ${r.uploading ? "opacity-50" : ""}`} />
                {r.uploading ? <span className="btn-spinner text-white" aria-label="Subiendo" /> : null}
                <button
                  type="button"
                  onClick={() => setReceipts((xs) => xs.filter((x) => x.key !== r.key))}
                  className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
                  aria-label="Quitar foto"
                >
                  <IconX className="size-3.5" strokeWidth={2.4} />
                </button>
              </div>
            ))}
            {receipts.length < MAX_RECEIPTS ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex size-[76px] flex-col items-center justify-center gap-1 rounded-[14px] border-[1.5px] border-dashed border-line-strong text-[11.5px] font-semibold text-muted transition-colors duration-300 hover:bg-surface"
              >
                <IconCamera className="size-5" />
                {receipts.length ? "Otra" : "Agregar"}
              </button>
            ) : null}
          </div>
        </div>

        {showNotes ? (
          <TextArea label="Notas" rows={2} placeholder="Algo que deban saber" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        ) : (
          <button type="button" onClick={() => setShowNotes(true)} className="text-[14px] font-semibold text-ink-2 underline decoration-line-strong underline-offset-4">
            + Agregar una nota
          </button>
        )}

        {expense && expense.paidById !== paidById ? (
          <Notice tone="info">Cambiaste quién pagó: la parte de quien pagaba antes quedará como pendiente de pago.</Notice>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
