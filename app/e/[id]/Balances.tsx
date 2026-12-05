import type { EventDetailDTO, MemberDTO } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Money } from "@/components/ui/Money";
import { Notice } from "@/components/ui/Notice";
import { IconArrowRight, IconCheck } from "@/components/ui/icons";
import { Eyebrow, SectionHeading } from "./bits";
import { pairDebts, type Debt } from "./logic";

const first = (m: MemberDTO | undefined) => (m ? m.name.split(/\s+/)[0] : "Alguien");

/** Resumen bajo el encabezado: tu saldo explicado (con quién), tu parte y aviso de presupuesto. */
export function Summary({ event, onSeeBalances }: { event: EventDetailDTO; onSeeBalances: () => void }) {
  const members = new Map(event.membersFull.map((m) => [m.id, m]));
  const me = event.myMemberId;
  const mine = event.balances.find((b) => b.memberId === me);
  const debts = pairDebts(event.expenses).filter((d) => d.from === me || d.to === me);
  const net = event.myNetCents;
  const over = event.budgetCents != null && event.totalCents > event.budgetCents;
  const nearBudget = event.budgetCents != null && !over && event.budgetCents > 0 && event.totalCents / event.budgetCents >= 0.85;

  return (
    <section aria-label="Resumen" className="space-y-3">
      <div className="tile overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 px-4 pb-3.5 pt-4 sm:px-5">
          <div className="min-w-0">
            <Eyebrow>Tu saldo</Eyebrow>
            <div className="display mt-1.5 text-[28px] leading-[1.05] sm:text-[32px]">
              {net > 0 ? (
                <>
                  Te deben <Money cents={net} className="text-favor" />
                </>
              ) : net < 0 ? (
                <>
                  Debes <Money cents={-net} className="text-contra" />
                </>
              ) : (
                "Estás a mano"
              )}
            </div>
          </div>
          {mine && mine.shareCents > 0 ? (
            <div className="text-right">
              <Eyebrow>Tu parte</Eyebrow>
              <div className="display tnum mt-1.5 text-[19px] leading-none">
                <Money cents={mine.shareCents} />
              </div>
            </div>
          ) : null}
        </div>
        {debts.length ? (
          <ul className="border-t border-dashed border-line-strong px-4 py-1.5 sm:px-5">
            {debts.slice(0, 4).map((d) => {
              const other = members.get(d.from === me ? d.to : d.from);
              const iOwe = d.from === me;
              return (
                <li key={`${d.from}-${d.to}`} className="flex items-center gap-2.5 py-1.5 text-[14px]">
                  <Avatar name={other?.name ?? "?"} size={24} />
                  <span className="min-w-0 flex-1 truncate text-ink-2">
                    {iOwe ? (
                      <>
                        Le debes a <b className="font-semibold text-ink">{first(other)}</b>
                      </>
                    ) : (
                      <>
                        <b className="font-semibold text-ink">{first(other)}</b> te debe
                      </>
                    )}
                  </span>
                  <Money cents={d.cents} plain className={`font-semibold ${iOwe ? "text-contra" : "text-favor"}`} />
                </li>
              );
            })}
            {debts.length > 4 ? (
              <li className="py-1.5">
                <button type="button" onClick={onSeeBalances} className="text-[13px] font-semibold text-ink-2 underline decoration-line-strong underline-offset-4">
                  Ver los {debts.length} saldos
                </button>
              </li>
            ) : null}
          </ul>
        ) : event.expenses.length ? (
          <p className="flex items-center gap-2 border-t border-dashed border-line-strong px-4 py-2.5 text-[14px] text-favor sm:px-5">
            <IconCheck className="size-4" strokeWidth={2.4} /> No tienes cuentas pendientes con nadie.
          </p>
        ) : null}
      </div>

      {over ? (
        <Notice tone="error">
          Se pasaron del presupuesto por <Money cents={event.totalCents - event.budgetCents!} plain className="font-bold" /> (
          <Money cents={event.totalCents} plain /> de <Money cents={event.budgetCents!} plain />
          ).
        </Notice>
      ) : nearBudget ? (
        <Notice tone="info">
          Ojo: ya van en el {Math.round((event.totalCents / event.budgetCents!) * 100)}% del presupuesto. Quedan{" "}
          <Money cents={event.budgetCents! - event.totalCents} plain className="font-bold" />.
        </Notice>
      ) : null}
      {event.status === "closed" ? (
        <Notice tone="info">Este evento está cerrado. Todavía se pueden registrar pagos de lo que quedó pendiente.</Notice>
      ) : null}
    </section>
  );
}

/** Saldos por persona y quién le debe a quién. */
export function BalancesSection({ event }: { event: EventDetailDTO }) {
  const members = new Map(event.membersFull.map((m) => [m.id, m]));
  const debts = pairDebts(event.expenses);
  const rows = [...event.balances].sort((a, b) => b.netCents - a.netCents);

  return (
    <section aria-labelledby="saldos-title">
      <SectionHeading id="saldos-title" title="Saldos" />
      <div className="tile overflow-hidden">
        <ul className="divide-y divide-line">
          {rows.map((b) => {
            const m = members.get(b.memberId);
            const isMe = b.memberId === event.myMemberId;
            return (
              <li key={b.memberId} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={m?.name ?? "?"} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold text-ink">
                    {m?.name ?? "?"}
                    {isMe ? <span className="font-normal text-muted"> (tú)</span> : null}
                  </div>
                  <div className="tnum text-[12.5px] leading-snug text-muted">
                    Le tocó <Money cents={b.shareCents} plain /> <span className="whitespace-nowrap">· puso <Money cents={b.paidOutCents} plain /></span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div
                    className={`text-[11px] font-bold uppercase tracking-[0.12em] ${b.netCents > 0 ? "text-favor" : b.netCents < 0 ? "text-contra" : "text-muted"}`}
                  >
                    {b.netCents > 0 ? (isMe ? "te deben" : "le deben") : b.netCents < 0 ? (isMe ? "debes" : "debe") : "a mano"}
                  </div>
                  {b.netCents !== 0 ? (
                    <div className="display tnum mt-0.5 text-[18px] leading-none">
                      <Money cents={b.netCents} abs toned />
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-dashed border-line-strong bg-surface-2/60 px-4 py-3">
          <Eyebrow className="mb-1.5">Quién le debe a quién</Eyebrow>
          {debts.length === 0 ? (
            <p className="flex items-center gap-2 py-1 text-[14px] text-favor">
              <IconCheck className="size-4" strokeWidth={2.4} /> {event.expenses.length ? "Todos están a mano." : "Todavía no hay deudas."}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {debts.map((d) => (
                <DebtRow key={`${d.from}-${d.to}`} d={d} members={members} meId={event.myMemberId} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function DebtRow({ d, members, meId }: { d: Debt; members: Map<string, MemberDTO>; meId: string }) {
  const a = members.get(d.from);
  const b = members.get(d.to);
  const name = (m: MemberDTO | undefined) => (m?.id === meId ? "Tú" : first(m));
  return (
    <li className="flex items-center gap-2 py-1.5 text-[14px]">
      <Avatar name={a?.name ?? "?"} size={22} />
      <span className="truncate font-semibold text-ink">{name(a)}</span>
      <IconArrowRight className="size-3.5 shrink-0 text-faint" />
      <span className="sr-only">le debe a</span>
      <Avatar name={b?.name ?? "?"} size={22} />
      <span className="min-w-0 flex-1 truncate font-semibold text-ink">{name(b)}</span>
      <Money cents={d.cents} plain className="shrink-0 font-semibold text-ink-2" />
    </li>
  );
}
