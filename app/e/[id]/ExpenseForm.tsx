"use client";
import { useEffect, useRef, useState } from "react";
import type { EventDetailDTO, ExpenseCurrency, ExpenseDTO, ExpenseInput, SplitMode } from "@/lib/types";
import { computeShares, distribute, type SplitRow } from "@/lib/money";
import { imageUrl } from "@/lib/cardStyle";
import { uploadImage } from "@/components/CardCustomizer";
import { Sheet, canAutoFocus } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Field, TextArea, TextField } from "@/components/ui/Field";
import { Collapse } from "@/components/ui/Collapse";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Money } from "@/components/ui/Money";
import { Segmented } from "@/components/ui/Segmented";
import { Avatar } from "@/components/ui/Avatar";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { IconCamera, IconCheck, IconX } from "@/components/ui/icons";
import { errorText, request } from "./client";
import { isoDay, parsePercent, parseRate, percentText, todayLocal, toMxn, usd, type FxQuote } from "./logic";

type Receipt = { key: string; id: string | null; src: string; local: boolean; uploading: boolean };

const MODES: { value: SplitMode; label: string }[] = [
  { value: "equal", label: "Iguales" },
  { value: "percent", label: "Porcentaje" },
  { value: "amount", label: "Monto" },
];
const MAX_RECEIPTS = 10;
const CURRENCIES: { value: ExpenseCurrency; label: string; title: string }[] = [
  { value: "MXN", label: "MXN", title: "Pesos mexicanos" },
  { value: "USD", label: "USD", title: "Dólares" },
];
const QUOTE_DAY = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const quoteDay = (day: string) => QUOTE_DAY.format(new Date(`${day}T00:00:00Z`)).replace(".", "");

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

  // En USD, el monto y los montos por persona se capturan en dólares (como los guarda el servidor en `original*`).
  const wasUsd = expense?.currency === "USD";
  const [currency, setCurrency] = useState<ExpenseCurrency>(expense?.currency ?? "MXN");
  const [amount, setAmount] = useState<number | null>(expense ? (wasUsd ? (expense.originalAmountCents ?? expense.amountCents) : expense.amountCents) : null);
  const [rateText, setRateText] = useState(expense?.fxRate ? expense.fxRate.toFixed(4) : "");
  // La tasa de un gasto ya guardado cuenta como fijada a mano: cambiar la fecha no la pisa.
  const [rateManual, setRateManual] = useState(wasUsd);
  const manualRef = useRef(wasUsd);
  const [quote, setQuote] = useState<(FxQuote & { asked: string }) | null>(null);
  const [fxState, setFxState] = useState<"idle" | "loading" | "error">("idle");
  const [fxError, setFxError] = useState<string | null>(null);
  const fxSeq = useRef(0);
  // Al pasar de USD a MXN se ofrece (no se impone) usar el equivalente en pesos.
  const [convertOffer, setConvertOffer] = useState<number | null>(null);
  const [title, setTitle] = useState(expense?.title ?? "");
  const [date, setDate] = useState(expense ? isoDay(expense.date) : todayLocal());
  const [paidById, setPaidById] = useState(expense?.paidById ?? event.myMemberId);
  const [lastOther, setLastOther] = useState<string | null>(null);
  if (paidById !== event.myMemberId && paidById !== lastOther) setLastOther(paidById);
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [showNotes, setShowNotes] = useState(!!expense?.notes);
  const [mode, setMode] = useState<SplitMode>(expense?.splitMode ?? "equal");
  const [included, setIncluded] = useState<Set<string>>(() => new Set(expense ? expense.shares.map((s) => s.memberId) : members.map((m) => m.id)));
  const [pct, setPct] = useState<Record<string, string>>(() =>
    Object.fromEntries((expense?.shares ?? []).filter((s) => s.percentBp != null).map((s) => [s.memberId, percentText(s.percentBp!)])),
  );
  const [amt, setAmt] = useState<Record<string, number | null>>(() =>
    expense?.splitMode === "amount" ? Object.fromEntries(expense.shares.map((s) => [s.memberId, wasUsd ? (s.originalCents ?? s.amountCents) : s.amountCents])) : {},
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

  const total = amount ?? 0; // en `currency`
  const isUsd = currency === "USD";
  const rate = isUsd ? parseRate(rateText) : null;
  const totalMxn = isUsd && rate != null && total > 0 ? toMxn(total, rate) : null;
  const chosen = members.filter((m) => included.has(m.id));
  const rows: SplitRow[] = chosen.map((m) => ({
    memberId: m.id,
    percentBp: parsePercent(pct[m.id] ?? "") ?? 0,
    amountCents: amt[m.id] ?? 0,
  }));
  const split = computeShares(total, mode, rows);
  const shareOf = new Map(split.ok ? split.shares.map((s) => [s.memberId, s.amountCents]) : []);
  // Equivalente en pesos por persona, repartido igual que en el servidor (sin perder centavos).
  const mxnOf = new Map<string, number>();
  if (split.ok && totalMxn != null) {
    const mx = distribute(totalMxn, split.shares.map((s) => s.amountCents));
    split.shares.forEach((s, i) => mxnOf.set(s.memberId, mx[i]));
  }
  const mxnFor = (id: string, usdCents: number | null) =>
    usdCents == null || rate == null ? null : (mxnOf.get(id) ?? toMxn(usdCents, rate));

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
  const payerOrder = [...members.filter((m) => m.id === event.myMemberId), ...members.filter((m) => m.id !== event.myMemberId)];
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? "otra persona";
  const firstOf = (id: string | null) => nameOf(id).split(/\s+/)[0];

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

  function setManual(v: boolean) {
    manualRef.current = v;
    setRateManual(v);
  }

  /** Consulta el tipo de cambio del día. `apply`: lo pone en el campo (si no lo fijó a mano, o si lo pidió). */
  async function loadFx(day: string, force = false) {
    const mine = ++fxSeq.current;
    setFxState("loading");
    setFxError(null);
    try {
      const q = await request<FxQuote>(`/api/fx?date=${encodeURIComponent(day)}`, "GET", undefined, "No pudimos consultar el tipo de cambio.");
      if (mine !== fxSeq.current) return;
      setQuote({ ...q, asked: day });
      setFxState("idle");
      if (force || !manualRef.current) {
        setRateText(q.rate.toFixed(4));
        setManual(false);
      }
    } catch (e) {
      if (mine !== fxSeq.current) return;
      setFxState("error");
      setFxError(errorText(e, "No pudimos consultar el tipo de cambio."));
    }
  }

  function chooseCurrency(next: ExpenseCurrency) {
    if (next === currency) return;
    if (next === "USD") {
      setConvertOffer(null);
      if (!manualRef.current || parseRate(rateText) == null) loadFx(date);
    } else {
      setConvertOffer(rate != null && total > 0 ? toMxn(total, rate) : null);
    }
    setCurrency(next);
  }

  function applyConverted() {
    if (convertOffer == null) return;
    if (mode === "amount" && total > 0) {
      const amounts = chosen.map((m) => amt[m.id] ?? 0);
      if (amounts.some((a) => a > 0)) {
        const mx = distribute(convertOffer, amounts);
        setAmt((p) => ({ ...p, ...Object.fromEntries(chosen.map((m, i) => [m.id, mx[i]])) }));
      }
    }
    setAmount(convertOffer);
    setConvertOffer(null);
  }

  function restoreRate() {
    if (quote && quote.asked === date) {
      setRateText(quote.rate.toFixed(4));
      setManual(false);
    } else {
      setManual(false);
      loadFx(date, true);
    }
  }

  function changeDate(next: string) {
    setDate(next);
    if (isUsd && !manualRef.current) loadFx(next);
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
  const rateError =
    isUsd && rate == null && (tried || rateText.trim() !== "") && fxState === "idle"
      ? "Escribe cuántos pesos vale 1 dólar (entre 1 y 200)."
      : null;
  const canSave = !!title.trim() && total > 0 && split.ok && (!isUsd || rate != null) && !uploading && !busy;

  async function save() {
    setTried(true);
    setError(null);
    if (!title.trim() || total <= 0) return;
    if (!split.ok) return setError(split.error);
    if (isUsd && rate == null) return setError("Falta un tipo de cambio válido para guardar en dólares.");
    if (uploading) return;
    const body: ExpenseInput = {
      title: title.trim(),
      notes: notes.trim() || null,
      amountCents: total,
      currency,
      ...(isUsd && rate != null ? { fxRate: rate } : {}),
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
            Faltan {isUsd ? usd(diff) : <Money cents={diff} plain showCents="always" />} por repartir
          </span>
        ) : (
          <span className="text-contra">
            Sobran {isUsd ? usd(-diff) : <Money cents={-diff} plain showCents="always" />}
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
        <div>
          <MoneyInput
            label="¿Cuánto fue en total?"
            size="lg"
            value={amount}
            onChange={(c) => {
              setAmount(c);
              setConvertOffer(null);
            }}
            autoFocus={!expense && canAutoFocus()}
            error={amountError}
            currency={currency}
            trailing={<Segmented label="Moneda" size="sm" value={currency} onChange={chooseCurrency} options={CURRENCIES} />}
          />
          <Collapse open={convertOffer != null && !isUsd}>
            <p className="pt-2 text-[13px] text-muted">
              ¿Lo querías en pesos?{" "}
              <button type="button" onClick={applyConverted} className="font-semibold text-ink-2 underline decoration-line-strong underline-offset-4">
                Usar el equivalente: {convertOffer != null ? <Money cents={convertOffer} plain showCents="always" /> : null}
              </button>
            </p>
          </Collapse>
          <Collapse open={isUsd}>
            <div className="pt-2.5">
              <div className="rounded-[18px] bg-paper-sunk/60 px-3.5 pb-3 pt-3 ring-1 ring-line">
                <div className="flex items-end justify-between gap-3">
                  <Field label="Tipo de cambio" className="w-[150px] shrink-0">
                    {({ id }) => (
                      <div className="relative">
                        <input
                          id={id}
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder={fxState === "loading" ? "…" : "0.0000"}
                          aria-invalid={rateError ? true : undefined}
                          aria-describedby="fx-status"
                          className="input input-money !h-11 !pr-14 !text-[17px]"
                          value={rateText}
                          onChange={(e) => {
                            setRateText(e.target.value.replace(/[^\d.,]/g, ""));
                            setManual(true);
                            setError(null);
                          }}
                          onBlur={() => {
                            const r = parseRate(rateText);
                            if (r != null) setRateText(r.toFixed(4));
                          }}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold tracking-wider text-muted">MXN</span>
                      </div>
                    )}
                  </Field>
                  <div className="min-w-0 pb-1.5 text-right">
                    <div className="text-[12px] font-semibold text-muted">En pesos</div>
                    <div className="display tnum truncate text-[21px] leading-tight" aria-live="polite">
                      {totalMxn != null ? (
                        <>
                          <span className="text-muted">= </span>
                          <Money cents={totalMxn} showCents="always" />
                          <span className="ml-1 font-sans text-[11px] font-semibold tracking-wider text-muted">MXN</span>
                        </>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </div>
                  </div>
                </div>
                <div id="fx-status" className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] leading-snug text-muted" aria-live="polite">
                  {fxState === "loading" ? (
                    <span>Consultando el tipo de cambio del {quoteDay(date)}…</span>
                  ) : rateError ? (
                    <span className="font-semibold text-contra">{rateError}</span>
                  ) : fxState === "error" && !rateManual ? null : rateManual ? (
                    <span>{expense?.fxRate != null && rate === expense.fxRate ? "Tasa guardada con el gasto." : "Escrito a mano."}</span>
                  ) : quote ? (
                    <span>
                      1 USD = {quote.rate.toFixed(4)} MXN · {quote.source}, {quoteDay(quote.date)}
                    </span>
                  ) : null}
                  {fxState === "error" ? (
                    <span className={rate == null ? "font-semibold text-contra" : "text-muted"}>
                      {rate == null ? (fxError ?? "No pudimos consultar el tipo de cambio. Escríbelo a mano.") : "No se pudo consultar la tasa del día."}{" "}
                      <button type="button" onClick={() => loadFx(date, rate == null)} className="font-semibold underline underline-offset-4">
                        Reintentar
                      </button>
                    </span>
                  ) : fxState === "idle" && rateManual && !(quote && quote.asked === date && rate === Math.round(quote.rate * 10000) / 10000) ? (
                    <button type="button" onClick={restoreRate} className="font-semibold text-ink-2 underline decoration-line-strong underline-offset-4">
                      {quote && quote.asked === date ? `Usar el consultado (${quote.rate.toFixed(4)})` : `Consultar el del ${quoteDay(date)}`}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </Collapse>
        </div>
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
          <TextField label="Fecha" type="date" value={date} onChange={(e) => changeDate(e.target.value || todayLocal())} />
          <div className="min-w-0">
            <span className="field-label">¿Quién pagó?</span>
            <div role="group" aria-label="¿Quién pagó?" className="flex flex-wrap gap-2 pt-0.5">
              {payerOrder.map((m) => {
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
            {!expense ? (
              <Collapse open={paidById !== event.myMemberId}>
                <p className="pt-2 text-[13px] leading-snug text-muted">
                  Lo registras a nombre de <b className="font-semibold text-ink-2">{nameOf(lastOther)}</b>: {firstOf(lastOther)} podrá editarlo y anotar los pagos que le hagan.
                </p>
              </Collapse>
            ) : null}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="field-label !mb-0">
              ¿Entre quiénes?{isUsd ? <span className="font-medium normal-case tracking-normal text-muted"> · en dólares</span> : null}
            </span>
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
                          le toca {isUsd ? usd(preview) : <Money cents={preview} plain />}
                          {isUsd && mxnFor(m.id, preview) != null ? <> · <Money cents={mxnFor(m.id, preview)!} plain /></> : null}
                        </span>
                      ) : null}
                      {mode === "amount" && on && isUsd && preview != null && preview > 0 && mxnFor(m.id, preview) != null ? (
                        <span className="tnum block text-[12.5px] text-muted">
                          = <Money cents={mxnFor(m.id, preview)!} plain /> MXN
                        </span>
                      ) : null}
                    </span>
                  </button>

                  {on && mode === "equal" ? (
                    <span className="shrink-0 text-right">
                      <span className="display tnum block text-[17px] leading-tight">
                        {preview != null ? <Money cents={preview} currency={currency} showCents="always" /> : "—"}
                      </span>
                      {isUsd && preview != null && mxnFor(m.id, preview) != null ? (
                        <span className="tnum block text-[12px] text-muted">
                          <Money cents={mxnFor(m.id, preview)!} plain showCents="always" /> MXN
                        </span>
                      ) : null}
                    </span>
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
                      currency={currency}
                      className={`${isUsd ? "w-[144px]" : "w-[128px]"} shrink-0 [&_.input]:!h-11 [&_.input]:text-right [&_.input]:!text-[17px]`}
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
