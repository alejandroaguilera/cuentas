import { requireUser } from "@/lib/auth";
import { listEvents } from "@/lib/data";
import { EventCard } from "@/components/EventCard";
import { EventRow } from "@/components/EventRow";
import { UserMenu } from "@/components/UserMenu";
import { Wordmark } from "@/components/Wordmark";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Money } from "@/components/ui/Money";
import { IconPlus } from "@/components/ui/icons";

// Sin loading.tsx a propósito: así la tarjeta y el encabezado del evento se emparejan en la transición.

export default async function Home() {
  const user = await requireUser();
  const events = await listEvents(user.id);
  const open = events.filter((e) => e.status === "open");
  const closed = events.filter((e) => e.status === "closed");

  // Totales globales por moneda principal (MXN). Otras monedas no se mezclan.
  const mxn = open.filter((e) => e.currency === "MXN");
  const favor = mxn.reduce((a, e) => a + Math.max(0, e.myNetCents), 0);
  const contra = mxn.reduce((a, e) => a + Math.max(0, -e.myNetCents), 0);
  const net = favor - contra;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-32 sm:px-8 sm:pb-20">
      <header className="flex items-center justify-between pt-[max(18px,env(safe-area-inset-top))] pb-2 sm:pt-7">
        <Wordmark />
        <UserMenu name={user.name} email={user.email} />
      </header>

      {events.length === 0 ? (
        <>
          <section className="rise pt-10">
            <h1 className="display text-[40px] leading-[1.02] sm:text-6xl">Hola, {firstName}.</h1>
          </section>
          <EmptyState
            className="rise mt-6 rounded-[28px] border border-line bg-surface/50 [--i:1]"
            title="Aquí vivirán tus cuentas"
            action={
              <Button href="/nuevo" size="lg" icon={<IconPlus />}>
                Crear mi primer evento
              </Button>
            }
          >
            Arma un viaje, una salida o una cena, invita a tu banda y Cuentas lleva quién pagó qué y quién le debe a quién.
          </EmptyState>
        </>
      ) : (
        <>
          <section className="rise pt-8 sm:pt-12">
            <p className="text-[15px] text-muted">Hola, {firstName}</p>
            <h1 className="display mt-1 text-[34px] leading-[1.05] sm:text-[52px]">
              {open.length === 0 ? (
                "Todo cerrado y en paz."
              ) : net > 0 ? (
                <>
                  Te deben <Money cents={net} className="text-favor" />
                </>
              ) : net < 0 ? (
                <>
                  Debes <Money cents={-net} className="text-contra" />
                </>
              ) : (
                "Andas a mano."
              )}
            </h1>

            {open.length > 0 ? (
              <div className="mt-6 grid grid-cols-2 overflow-hidden rounded-[22px] bg-surface shadow-ui-sm ring-1 ring-line sm:max-w-lg">
                <div className="px-4 py-4 sm:px-5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
                    <span className="size-1.5 rounded-full bg-favor" /> A tu favor
                  </div>
                  <div className="display mt-1.5 text-[26px] leading-none text-favor">
                    <Money cents={favor} />
                  </div>
                </div>
                <div className="border-l border-dashed border-line-strong px-4 py-4 sm:px-5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
                    <span className="size-1.5 rounded-full bg-contra" /> En contra
                  </div>
                  <div className="display mt-1.5 text-[26px] leading-none text-contra">
                    <Money cents={contra} />
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          <section className="mt-10">
            <div className="mb-4 flex items-end justify-between">
              <h2 className="display text-[22px]">
                Abiertos <span className="tnum text-muted">· {open.length}</span>
              </h2>
              <Button href="/nuevo" variant="secondary" size="sm" icon={<IconPlus />} className="hidden sm:inline-flex">
                Nuevo evento
              </Button>
            </div>
            {open.length === 0 ? (
              <p className="rounded-[20px] border border-dashed border-line-strong px-5 py-6 text-center text-[15px] text-muted">
                No tienes eventos abiertos. ¿Se viene otro plan?
              </p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
                {/* Sin animación de entrada en las tarjetas: competiría con el morph al volver del evento. */}
                {open.map((e) => (
                  <EventCard key={e.id} event={e} href={`/e/${e.id}`} />
                ))}
              </div>
            )}
          </section>

          {closed.length > 0 ? (
            <section className="mt-12">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Cerrados · {closed.length}</h2>
              <div className="-mx-2 divide-y divide-line">
                {closed.map((e) => (
                  <EventRow key={e.id} event={e} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      {/* Botón flotante en celular */}
      {events.length > 0 ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[max(20px,env(safe-area-inset-bottom))] sm:hidden">
          <Button href="/nuevo" size="lg" icon={<IconPlus />} className="pointer-events-auto shadow-ui-lg">
            Nuevo evento
          </Button>
        </div>
      ) : null}
    </main>
  );
}
