"use client";
import { useRef, useState } from "react";
import type { EventDetailDTO, ExpenseDTO } from "@/lib/types";
import { EventHero } from "@/components/EventHero";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { Notice } from "@/components/ui/Notice";
import { Money } from "@/components/ui/Money";
import { useToast } from "@/components/ui/Toast";
import { IconEdit, IconLock, IconPlus } from "@/components/ui/icons";
import { BalancesSection, Summary } from "./Balances";
import { ExpensesSection } from "./Expenses";
import { ExpenseSheet } from "./ExpenseForm";
import { PeopleSection } from "./People";
import { PlaceSection } from "./Place";
import { EditEventSheet } from "./EditEvent";
import { errorText, request } from "./client";
import { withPaid } from "./logic";

type Tab = "gastos" | "saldos" | "personas" | "lugar";

/**
 * Pantalla del evento (cliente). Recibe el DTO del server component y, tras cada mutación,
 * usa el EventDetailDTO que devuelve el API como nuevo estado.
 */
export function EventScreen({ initial }: { initial: EventDetailDTO }) {
  const toast = useToast();
  const [event, setEvent] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setEvent(initial);
  }
  const canEdit = event.isOwner;
  const canAdd = canEdit && event.status === "open";

  const [tab, setTab] = useState<Tab>("gastos");
  const tabsRef = useRef<HTMLDivElement>(null);
  const [expenseSheet, setExpenseSheet] = useState<{ open: boolean; expense: ExpenseDTO | null; key: number }>({ open: false, expense: null, key: 0 });
  const [editSheet, setEditSheet] = useState({ open: false, key: 0, focusAddress: false });
  const [deleting, setDeleting] = useState<ExpenseDTO | null>(null);
  const [deletingShown, setDeletingShown] = useState<ExpenseDTO | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  // Cada cambio que viene del servidor sube la secuencia; una respuesta vieja de un pago no pisa una más nueva.
  const seq = useRef(0);

  if (deleting && deleting !== deletingShown) setDeletingShown(deleting);

  function applyServer(dto: EventDetailDTO | ((e: EventDetailDTO) => EventDetailDTO)) {
    seq.current++;
    setEvent(dto);
  }

  function chooseTab(t: Tab) {
    setTab(t);
    const el = tabsRef.current;
    if (el && el.getBoundingClientRect().top <= 1) {
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top, behavior: "instant" as ScrollBehavior });
    }
  }

  const openNewExpense = () => {
    setExpenseSheet((s) => ({ open: true, expense: null, key: s.key + 1 }));
  };
  const openEditExpense = (x: ExpenseDTO) => setExpenseSheet((s) => ({ open: true, expense: x, key: s.key + 1 }));
  const openEdit = (focusAddress = false) => setEditSheet((s) => ({ open: true, key: s.key + 1, focusAddress }));

  async function setPaid(x: ExpenseDTO, memberId: string, paidCents: number) {
    const before = event.expenses.find((e) => e.id === x.id)?.shares.find((s) => s.memberId === memberId)?.paidCents ?? 0;
    const name = event.membersFull.find((m) => m.id === memberId)?.name.split(/\s+/)[0] ?? "";
    const mine = ++seq.current;
    setEvent((e) => withPaid(e, x.id, memberId, paidCents));
    try {
      const dto = await request<EventDetailDTO>(`/api/events/${event.id}/expenses/${x.id}/shares/${memberId}`, "PATCH", { paidCents });
      if (mine === seq.current) setEvent(dto);
      const share = x.shares.find((s) => s.memberId === memberId);
      toast(
        paidCents === 0
          ? `Listo, ${name} vuelve a deber su parte.`
          : share && paidCents >= share.amountCents
            ? `${name} ya quedó saldado en “${x.title}”.`
            : `Abono registrado. ${name} lleva pagado ${new Intl.NumberFormat("es-MX", { style: "currency", currency: event.currency }).format(paidCents / 100)}.`,
        { tone: "success", ms: 2600 },
      );
    } catch (err) {
      setEvent((e) => withPaid(e, x.id, memberId, before));
      toast(errorText(err, "No se pudo registrar el pago."), { tone: "error" });
    }
  }

  async function deleteExpense() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const dto = await request<EventDetailDTO>(`/api/events/${event.id}/expenses/${deleting.id}`, "DELETE", undefined, "No se pudo borrar el gasto.");
      applyServer(dto);
      toast(`Borraste “${deleting.title}”.`, { tone: "success" });
      setDeleting(null);
    } catch (err) {
      toast(errorText(err), { tone: "error" });
    } finally {
      setDeleteBusy(false);
    }
  }

  const panel = (t: Tab) => (tab === t ? "" : "hidden lg:block");

  return (
    <>
      <EventHero
        event={event}
        className="lg:max-w-5xl"
        actions={
          canEdit ? (
            <button type="button" className="icon-btn" data-on-card aria-label="Editar evento" title="Editar evento" onClick={() => openEdit()}>
              <IconEdit className="size-[18px]" />
            </button>
          ) : (
            <span className="card-pill text-[12.5px] font-semibold">
              <IconLock className="size-3.5" /> Solo lectura
            </span>
          )
        }
      />

      <section id="event-content" data-slot="evento-contenido" className="mx-auto mt-5 w-full max-w-3xl px-4 sm:mt-7 sm:px-6 lg:max-w-5xl">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-10">
          <div className="lg:col-start-1 lg:row-start-1">
            <Summary event={event} onSeeBalances={() => chooseTab("saldos")} />
          </div>

          <div ref={tabsRef} className="sticky top-0 z-20 -mx-4 mt-5 bg-paper/85 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
            <Segmented
              label="Secciones del evento"
              className="w-full"
              value={tab}
              onChange={chooseTab}
              options={[
                { value: "gastos", label: "Gastos" },
                { value: "saldos", label: "Saldos" },
                { value: "personas", label: "Personas" },
                { value: "lugar", label: "Lugar" },
              ]}
            />
          </div>

          <div className={`mt-3 lg:col-start-1 lg:row-start-2 lg:mt-9 ${panel("gastos")}`}>
            <ExpensesSection
              event={event}
              canEdit={canEdit}
              canAdd={canAdd}
              highlightId={highlight}
              onAdd={openNewExpense}
              onEdit={openEditExpense}
              onDelete={setDeleting}
              onPaid={setPaid}
            />
          </div>

          <div className="mt-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:space-y-9">
            <div className={panel("saldos")}>
              <BalancesSection event={event} />
            </div>
            <div className={panel("personas")}>
              <PeopleSection event={event} canEdit={canEdit} onChange={applyServer} />
            </div>
            <div className={panel("lugar")}>
              <PlaceSection event={event} canEdit={canEdit} onAddAddress={() => openEdit(true)} />
            </div>
          </div>
        </div>
      </section>

      {/* Registrar gasto: siempre a un toque en celular */}
      {canAdd ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[max(20px,env(safe-area-inset-bottom))] lg:hidden">
          <Button size="lg" icon={<IconPlus />} className="pointer-events-auto shadow-ui-lg" onClick={openNewExpense}>
            Registrar gasto
          </Button>
        </div>
      ) : null}

      {canEdit ? (
        <>
          <ExpenseSheet
            key={`x${expenseSheet.key}`}
            open={expenseSheet.open}
            expense={expenseSheet.expense}
            event={event}
            onClose={() => setExpenseSheet((s) => ({ ...s, open: false }))}
            onSaved={(dto, created) => {
              const before = new Set(event.expenses.map((x) => x.id));
              applyServer(dto);
              setExpenseSheet((s) => ({ ...s, open: false }));
              if (created) {
                setHighlight(dto.expenses.find((x) => !before.has(x.id))?.id ?? null);
                setTab("gastos");
              }
              toast(created ? "Gasto registrado." : "Gasto actualizado.", { tone: "success" });
            }}
          />
          <EditEventSheet
            key={`e${editSheet.key}`}
            open={editSheet.open}
            focusAddress={editSheet.focusAddress}
            event={event}
            onClose={() => setEditSheet((s) => ({ ...s, open: false }))}
            onSaved={applyServer}
          />
          <Sheet
            open={!!deleting}
            onClose={() => setDeleting(null)}
            title="¿Borrar este gasto?"
            footer={
              <div className="flex gap-3">
                <Button variant="secondary" size="lg" className="flex-1" onClick={() => setDeleting(null)}>
                  Cancelar
                </Button>
                <Button variant="danger" size="lg" className="flex-1" onClick={deleteExpense} loading={deleteBusy}>
                  Borrar
                </Button>
              </div>
            }
          >
            {deletingShown ? (
              <div className="space-y-3 pt-1">
                <p className="text-[15px] leading-relaxed text-ink-2">
                  Se borra <b className="text-ink">“{deletingShown.title}”</b> por <Money cents={deletingShown.amountCents} plain className="font-semibold text-ink" />,
                  con su reparto{deletingShown.receiptImageIds.length ? " y sus tickets" : ""}.
                </p>
                {deletingShown.shares.some((s) => s.memberId !== deletingShown.paidById && s.paidCents > 0) ? (
                  <Notice tone="info">Ya habías registrado pagos en este gasto; también se borran.</Notice>
                ) : null}
              </div>
            ) : null}
          </Sheet>
        </>
      ) : null}
    </>
  );
}
