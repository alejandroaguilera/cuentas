"use client";
import { useState } from "react";
import type { EventDetailDTO, ExpenseDTO, ExpenseLogDTO, MemberDTO } from "@/lib/types";
import { imageUrl } from "@/lib/cardStyle";
import { Avatar } from "@/components/ui/Avatar";
import { Money } from "@/components/ui/Money";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { Lightbox } from "@/components/ui/Lightbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconCheck, IconChevronDown, IconEdit, IconPlus, IconReceipt, IconTrash, IconUndo, IconUsers } from "@/components/ui/icons";
import { SectionHeading } from "./bits";
import { dayLabel, fullWhen, isoDay, pendingOf, stub, usd, whenLabel } from "./logic";

const MODE_LABEL = { equal: "partes iguales", percent: "por porcentaje", amount: "por monto" } as const;

export function ExpensesSection({
  event,
  canAdd,
  highlightId,
  onAdd,
  onEdit,
  onDelete,
  onPaid,
}: {
  event: EventDetailDTO;
  /** Puede registrar gastos nuevos (evento abierto). */
  canAdd: boolean;
  highlightId: string | null;
  onAdd: () => void;
  onEdit: (x: ExpenseDTO) => void;
  onDelete: (x: ExpenseDTO) => void;
  onPaid: (x: ExpenseDTO, memberId: string, paidCents: number) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const members = new Map(event.membersFull.map((m) => [m.id, m]));

  // Agrupa por día (vienen más recientes primero).
  const groups: { day: string; items: ExpenseDTO[] }[] = [];
  for (const x of event.expenses) {
    const day = isoDay(x.date);
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.items.push(x);
    else groups.push({ day, items: [x] });
  }

  return (
    <section aria-labelledby="gastos-title">
      <SectionHeading
        id="gastos-title"
        title="Gastos"
        count={event.expenses.length || undefined}
        aside={
          canAdd && event.expenses.length > 0 ? (
            <Button size="sm" icon={<IconPlus />} onClick={onAdd} className="hidden lg:inline-flex">
              Registrar gasto
            </Button>
          ) : null
        }
      />

      {event.expenses.length === 0 ? (
        <EmptyState
          className="tile !py-9"
          title="Aún no hay gastos"
          action={
            canAdd ? (
              <Button size="lg" icon={<IconPlus />} onClick={onAdd}>
                Registrar el primero
              </Button>
            ) : null
          }
        >
          {canAdd
            ? "Anota lo que pagaste y con quién se reparte. Cuentas lleva quién le debe a quién."
            : "Este evento está cerrado y no tiene gastos."}
        </EmptyState>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <div key={g.day}>
              <h3 className="mb-2 px-1 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">{dayLabel(g.day)}</h3>
              <ul className="space-y-2.5">
                {g.items.map((x) => (
                  <ExpenseCard
                    key={x.id}
                    expense={x}
                    event={event}
                    members={members}
                    open={openId === x.id}
                    fresh={highlightId === x.id}
                    onToggle={() => setOpenId((o) => (o === x.id ? null : x.id))}
                    onEdit={() => onEdit(x)}
                    onDelete={() => onDelete(x)}
                    onPaid={(memberId, cents) => onPaid(x, memberId, cents)}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {event.deletedLog.length ? <DeletedLog entries={event.deletedLog} /> : null}
    </section>
  );
}

const VERB: Record<ExpenseLogDTO["action"], string> = {
  created: "registró el gasto",
  edited: "lo editó",
  paid: "anotó un pago",
  deleted: "lo borró",
};

/** Botón discreto que pliega/despliega una sección secundaria (historial, borrados). */
function Disclosure({
  open,
  onToggle,
  controls,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  controls: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      className="-mx-1 inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-[12px] font-bold uppercase tracking-[0.14em] text-muted transition-colors duration-200 hover:text-ink-2"
    >
      {children}
      <IconChevronDown className={`size-3.5 transition-transform duration-[440ms] ease-[var(--ease-in-out)] ${open ? "rotate-180" : ""}`} strokeWidth={2.4} />
    </button>
  );
}

/** Línea de tiempo de un gasto (más reciente arriba). */
function Timeline({ entries }: { entries: ExpenseLogDTO[] }) {
  const now = new Date();
  return (
    <ol className="relative mt-2 space-y-3.5 pl-5 before:absolute before:bottom-1.5 before:left-[5px] before:top-1.5 before:w-px before:bg-line-strong">
      {entries.map((h) => (
        <li key={h.id} className="relative">
          <span
            className={`absolute -left-5 top-[5px] size-[11px] rounded-full ring-[3px] ring-surface ${
              h.action === "created" ? "bg-ink" : h.action === "paid" ? "bg-favor" : h.action === "deleted" ? "bg-contra" : "bg-muted"
            }`}
            aria-hidden
          />
          <div className="text-[13.5px] leading-snug text-ink-2">
            <b className="font-semibold text-ink">{h.actorName}</b> {VERB[h.action]}
            <time dateTime={h.at} title={fullWhen(h.at)} className="tnum text-muted">
              {" "}
              · {whenLabel(h.at, now)}
            </time>
          </div>
          {h.changes.length ? (
            <ul className="mt-1 space-y-0.5 text-[12.5px] leading-snug text-muted [overflow-wrap:anywhere]">
              {h.changes.map((c, i) => (
                <li key={i} className="tnum">
                  {c}
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function DeletedLog({ entries }: { entries: EventDetailDTO["deletedLog"] }) {
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  if (open && !everOpened) setEverOpened(true);
  const now = new Date();
  return (
    <div className="mt-6 px-1">
      <Disclosure open={open} onToggle={() => setOpen((o) => !o)} controls="gastos-borrados">
        Gastos borrados · <span className="tnum">{entries.length}</span>
      </Disclosure>
      <Collapse open={open} id="gastos-borrados">
        {everOpened ? (
          <ul className="mt-1 divide-y divide-line">
            {entries.map((d) => (
              <li key={d.id} className="py-2.5 text-[13.5px] leading-snug">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-ink-2 [overflow-wrap:anywhere]">
                    <b className="font-semibold text-ink">{d.actorName}</b> borró <span className="text-ink">“{d.expenseTitle}”</span>
                  </span>
                  {d.changes[0] ? <span className="tnum shrink-0 text-right text-[12.5px] font-semibold text-ink-2 line-through decoration-line-strong">{d.changes[0].split(" (")[0]}</span> : null}
                </div>
                <div className="tnum mt-0.5 text-[12.5px] text-muted">
                  <time dateTime={d.at} title={fullWhen(d.at)}>
                    {whenLabel(d.at, now)}
                  </time>
                  {d.changes[0]?.includes(" (") ? <> · {d.changes[0].slice(d.changes[0].indexOf(" (") + 2, -1)}</> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </Collapse>
    </div>
  );
}

/** "Solo Katia y Alejandro pueden editarlo y anotar sus pagos." (quien pagó, quien lo registró y el creador del evento). */
function managersNote(x: ExpenseDTO, event: EventDetailDTO, members: Map<string, MemberDTO>) {
  const owner = event.membersFull.find((m) => m.isOwner);
  const ids = [...new Set([x.paidById, x.createdById, owner?.id].filter((id): id is string => !!id))];
  const names = ids.map((id) => members.get(id)?.name.split(/\s+/)[0]).filter((n): n is string => !!n);
  if (!names.length) return "Solo quien lo registró o lo pagó puede editarlo.";
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
  return `Solo ${list} ${names.length === 1 ? "puede" : "pueden"} editarlo y anotar sus pagos.`;
}

function firstName(m: MemberDTO | undefined, meId: string) {
  if (!m) return "Alguien";
  if (m.id === meId) return "Tú";
  return m.name.split(/\s+/)[0];
}

function ExpenseCard({
  expense: x,
  event,
  members,
  open,
  fresh,
  onToggle,
  onEdit,
  onDelete,
  onPaid,
}: {
  expense: ExpenseDTO;
  event: EventDetailDTO;
  members: Map<string, MemberDTO>;
  open: boolean;
  fresh: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onPaid: (memberId: string, cents: number) => void;
}) {
  const [everOpened, setEverOpened] = useState(open);
  const [viewer, setViewer] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyEver, setHistoryEver] = useState(false);
  if (open && !everOpened) setEverOpened(true);
  if (historyOpen && !historyEver) setHistoryEver(true);

  const payer = members.get(x.paidById);
  const pending = pendingOf(x);
  const { day, month } = stub(x.date);
  const detailId = `gasto-${x.id}`;
  const myShare = x.shares.find((s) => s.memberId === event.myMemberId);
  const isUsd = x.currency === "USD" && x.originalAmountCents != null;
  const edited = x.history.some((h) => h.action === "edited");
  // Quién lo anotó: el primer "created" del historial (viene más reciente primero) o createdById.
  const createdLog = [...x.history].reverse().find((h) => h.action === "created");
  const recorder = x.createdById ? members.get(x.createdById) : undefined;
  const recordedByOther = x.createdById != null && x.createdById !== x.paidById;
  const recorderName = !recordedByOther
    ? null
    : x.createdById === event.myMemberId
      ? "ti"
      : (recorder?.name.split(/\s+/)[0] ?? createdLog?.actorName.split(/\s+/)[0] ?? "alguien más");
  const historyId = `historial-${x.id}`;

  return (
    <li className={`tile overflow-hidden ${fresh ? "rise" : ""}`} data-open={open ? "" : undefined}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={detailId}
        className="flex w-full items-stretch text-left"
      >
        {/* Talón con la fecha, separado por perforación */}
        <span className="flex w-[58px] shrink-0 flex-col items-center justify-center py-3 sm:w-[66px]" aria-hidden>
          <span className="display tnum text-[24px] font-[560] leading-none">{day}</span>
          <span className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">{month}</span>
        </span>
        <span className="my-2.5 w-px shrink-0 bg-[linear-gradient(to_bottom,var(--line-strong)_50%,transparent_50%)] bg-[length:1px_6px]" aria-hidden />
        <span className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3.5 pr-3 sm:pl-4 sm:pr-4">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[16px] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{x.title}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
              <span className="truncate">{x.paidById === event.myMemberId ? "Pagaste tú" : `Pagó ${firstName(payer, event.myMemberId)}`}</span>
              <span aria-hidden>·</span>
              <span className="inline-flex shrink-0 items-center gap-0.5" title={`${x.shares.length} en el reparto`}>
                <IconUsers className="size-[14px]" />
                <span className="tnum">{x.shares.length}</span>
                <span className="sr-only">personas</span>
              </span>
              {x.receiptImageIds.length ? (
                <>
                  <IconReceipt className="size-[14px] shrink-0" />
                  <span className="sr-only">con ticket</span>
                </>
              ) : null}
            </span>
            {isUsd || recorderName || edited ? (
              <span className="tnum mt-0.5 flex flex-wrap items-center gap-x-1 text-[12px] leading-snug text-muted [&>span:not(:last-child)]:after:ml-1 [&>span:not(:last-child)]:after:content-['·']">
                {isUsd ? (
                  <span className="whitespace-nowrap" title={`Pagado en dólares, tipo de cambio ${x.fxRate?.toFixed(4)}`}>
                    {usd(x.originalAmountCents!)} · TC {x.fxRate?.toFixed(4)}
                  </span>
                ) : null}
                {recorderName ? <span className="whitespace-nowrap">registrado por {recorderName}</span> : null}
                {edited ? <span className="whitespace-nowrap">editado</span> : null}
              </span>
            ) : null}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <span className="display tnum text-[20px] leading-none">
              <Money cents={x.amountCents} />
            </span>
            {pending === 0 ? (
              <span className="pill" data-tone="favor">
                <IconCheck className="size-3" strokeWidth={2.8} /> Saldado
              </span>
            ) : (
              <span className="pill" data-tone="contra">
                Faltan <Money cents={pending} plain />
              </span>
            )}
          </span>
          <IconChevronDown
            className={`size-4 shrink-0 text-muted transition-transform duration-[440ms] ease-[var(--ease-in-out)] ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      <Collapse open={open} id={detailId}>
        {everOpened ? (
          <div className="border-t border-dashed border-line-strong px-3.5 pb-4 pt-3 sm:px-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[13px] text-muted">
              <span>
                Reparto {MODE_LABEL[x.splitMode]} · {x.shares.length} {x.shares.length === 1 ? "persona" : "personas"}
              </span>
              {myShare && myShare.memberId !== x.paidById ? (
                <span className="font-semibold text-ink-2">
                  Te toca <Money cents={myShare.amountCents} plain />
                </span>
              ) : null}
            </div>

            <ul className="mt-2 divide-y divide-line">
              {x.shares.map((s) => (
                <ShareRow
                  key={s.memberId}
                  member={members.get(s.memberId)}
                  meId={event.myMemberId}
                  isPayer={s.memberId === x.paidById}
                  amountCents={s.amountCents}
                  originalCents={isUsd ? s.originalCents : null}
                  percentBp={x.splitMode === "percent" ? s.percentBp : null}
                  paidCents={s.paidCents}
                  canEdit={x.canSettle}
                  onPaid={(c) => onPaid(s.memberId, c)}
                />
              ))}
            </ul>
            {!x.shares.some((s) => s.memberId === x.paidById) ? (
              <p className="mt-1 text-[13px] text-muted">
                {firstName(payer, event.myMemberId)} pagó la cuenta pero no entra en el reparto.
              </p>
            ) : null}

            {x.receiptImageIds.length ? (
              <div className="mt-4">
                <div className="mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Tickets</div>
                <div className="flex flex-wrap gap-2.5">
                  {x.receiptImageIds.map((id, i) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setViewer(i)}
                      className="size-[72px] overflow-hidden rounded-[12px] bg-paper-sunk shadow-ui-sm ring-1 ring-line transition-transform duration-200 ease-[var(--ease-in-out)] active:scale-95"
                      aria-label={`Ver ticket ${i + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- ticket del usuario */}
                      <img src={imageUrl(id)} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
                <Lightbox images={x.receiptImageIds.map(imageUrl)} index={viewer} onClose={() => setViewer(null)} label={`Ticket · ${x.title}`} />
              </div>
            ) : null}

            {x.notes ? (
              <p className="mt-4 whitespace-pre-line rounded-[14px] bg-paper-sunk/70 px-3.5 py-2.5 text-[14px] leading-relaxed text-ink-2">{x.notes}</p>
            ) : null}

            {isUsd ? (
              <p className="tnum mt-3 text-[12.5px] text-muted">
                Se pagó en dólares: {usd(x.originalAmountCents!)} a {x.fxRate?.toFixed(4)} pesos por dólar. Los saldos y pagos van en pesos.
              </p>
            ) : null}

            {x.history.length ? (
              <div className="mt-4">
                <Disclosure open={historyOpen} onToggle={() => setHistoryOpen((o) => !o)} controls={historyId}>
                  Historial · <span className="tnum">{x.history.length}</span>
                </Disclosure>
                <Collapse open={historyOpen} id={historyId}>
                  {historyEver ? (
                    <div className="pb-1">
                      <Timeline entries={x.history} />
                    </div>
                  ) : null}
                </Collapse>
              </div>
            ) : null}

            {x.canManage ? (
              <div className="mt-4 flex items-center justify-end gap-2">
                <Button size="sm" variant="ghost" icon={<IconTrash />} onClick={onDelete} className="!text-contra">
                  Borrar
                </Button>
                <Button size="sm" variant="secondary" icon={<IconEdit />} onClick={onEdit}>
                  Editar
                </Button>
              </div>
            ) : (
              <p className="mt-4 text-[12.5px] leading-snug text-muted">{managersNote(x, event, members)}</p>
            )}
          </div>
        ) : null}
      </Collapse>
    </li>
  );
}

function ShareRow({
  member,
  meId,
  isPayer,
  amountCents,
  originalCents,
  percentBp,
  paidCents,
  canEdit,
  onPaid,
}: {
  member: MemberDTO | undefined;
  meId: string;
  isPayer: boolean;
  amountCents: number;
  originalCents: number | null;
  percentBp: number | null;
  paidCents: number;
  canEdit: boolean;
  onPaid: (cents: number) => void;
}) {
  const [partial, setPartial] = useState(false);
  const [value, setValue] = useState<number | null>(null);
  const name = member?.name ?? "Alguien";
  const isMe = member?.id === meId;
  const left = Math.max(0, amountCents - paidCents);
  const done = isPayer || left === 0;
  const tooMuch = value != null && value > left;

  return (
    <li className="py-2.5">
      <div className="flex items-center gap-3">
        <Avatar name={name} size={32} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-ink">
            {name}
            {isMe ? <span className="font-normal text-muted"> (tú)</span> : null}
          </div>
          <div className="tnum text-[12.5px] text-muted">
            {isPayer ? (
              isMe ? "Pagaste la cuenta · tu parte ya está cubierta" : "Pagó la cuenta · su parte ya está cubierta"
            ) : left === 0 ? (
              <span className="text-favor">{isMe ? "Ya pagaste todo" : "Ya pagó todo"}</span>
            ) : paidCents > 0 ? (
              <>
                {isMe ? "Pagaste" : "Pagó"} <Money cents={paidCents} plain /> · <span className="text-contra">faltan <Money cents={left} plain /></span>
              </>
            ) : (
              <span className="text-contra">{isMe ? "Debes todo" : "Debe todo"}</span>
            )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="display tnum text-[17px] leading-none">
            <Money cents={amountCents} showCents="auto" />
          </div>
          {originalCents != null || percentBp != null ? (
            <div className="tnum mt-1 text-[11.5px] text-muted">
              {originalCents != null ? usd(originalCents) : null}
              {originalCents != null && percentBp != null ? " · " : null}
              {percentBp != null ? `${(percentBp / 100).toLocaleString("es-MX")}%` : null}
            </div>
          ) : null}
        </div>
      </div>

      {canEdit && !isPayer ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:pl-11">
          {left > 0 ? (
            <>
              <Button size="sm" variant="secondary" icon={<IconCheck />} onClick={() => onPaid(amountCents)} className="!h-8 !px-3 !text-[13px]">
                Pagó todo
              </Button>
              {!partial ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setValue(null);
                    setPartial(true);
                  }}
                  className="!h-8 !px-3 !text-[13px]"
                >
                  Abono
                </Button>
              ) : null}
            </>
          ) : null}
          {paidCents > 0 ? (
            <Button size="sm" variant="ghost" icon={<IconUndo />} onClick={() => onPaid(0)} className="!h-8 !px-3 !text-[13px] text-muted">
              Deshacer
            </Button>
          ) : null}
        </div>
      ) : null}

      <Collapse open={partial && !done}>
        <form
          className="flex items-start gap-2 pt-2 sm:pl-11"
          onSubmit={(e) => {
            e.preventDefault();
            if (value == null || value <= 0 || tooMuch) return;
            onPaid(paidCents + value);
            setPartial(false);
          }}
        >
          <MoneyInput
            className="min-w-0 flex-1 [&_.input]:!h-10 [&_.input]:!text-[17px]"
            value={value}
            onChange={setValue}
            placeholder={`hasta ${(left / 100).toLocaleString("es-MX")}`}
            error={tooMuch ? "Es más de lo que le falta." : null}
          />
          <Button type="submit" size="sm" className="!h-10" disabled={value == null || value <= 0 || tooMuch}>
            Abonar
          </Button>
          <button type="button" onClick={() => setPartial(false)} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-paper-sunk" aria-label="Cancelar">
            ×
          </button>
        </form>
      </Collapse>
    </li>
  );
}
