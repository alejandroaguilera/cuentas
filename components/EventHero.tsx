import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import type { EventSummaryDTO } from "@/lib/types";
import { KIND_LABELS, formatDateRange } from "@/lib/cardStyle";
import { CardBalance, cardSurface, cardVT, titleVT } from "./EventCard";
import { AvatarStack } from "./ui/Avatar";
import { Money } from "./ui/Money";
import { IconBack, IconPin, KindIcon } from "./ui/icons";

/**
 * La tarjeta "abierta": encabezado de /e/[id]. Comparte nombre de view-transition con la
 * tarjeta del home (`card-<id>` y `card-title-<id>`), así que al navegar se transforma una en otra.
 *
 *   <EventHero event={detail} actions={<Button size="sm" variant="secondary">Editar</Button>} />
 *
 * `actions` se pinta arriba a la derecha (sobre la tarjeta: usa `.icon-btn[data-on-card]` o
 * botones pequeños). `children` se pinta dentro de la tarjeta, debajo de los totales.
 */
export function EventHero({
  event,
  actions,
  children,
  backHref = "/",
  className = "",
}: {
  event: EventSummaryDTO & { address?: string | null; description?: string | null };
  actions?: ReactNode;
  children?: ReactNode;
  backHref?: string;
  /** Clases extra para el contenedor (p. ej. ensanchar en escritorio: `lg:max-w-5xl`). */
  className?: string;
}) {
  const { attrs, layers } = cardSurface(event.cardStyle);
  const dates = formatDateRange(event.startsAt, event.endsAt);
  const budget = event.budgetCents ?? null;
  const used = budget ? Math.min(1, event.totalCents / budget) : 0;
  const over = budget != null && event.totalCents > budget;

  return (
    <header className={`mx-auto w-full max-w-3xl sm:px-6 sm:pt-6 ${className}`}>
      <ViewTransition name={cardVT(event.id)} share="card-morph" default="none">
        <div
          className="card w-full [--card-radius:0_0_30px_30px] sm:[--card-radius:30px]"
          style={{ ...attrs.style }}
          data-tone={attrs["data-tone"]}
          data-texture={attrs["data-texture"]}
          data-blend={attrs["data-blend"]}
          data-has-image={attrs["data-has-image"]}
        >
          {layers}
          <div className="card-content flex min-h-[360px] flex-col px-5 pb-5 pt-[max(14px,env(safe-area-inset-top))] sm:min-h-[380px] sm:px-8 sm:pb-7 sm:pt-6">
            <div className="flex items-center justify-between gap-3">
              <Link href={backHref} transitionTypes={["card-close"]} className="icon-btn" data-on-card aria-label="Volver a mis cuentas">
                <IconBack className="size-5" />
              </Link>
              <div className="flex items-center gap-2">{actions}</div>
            </div>

            <div className="mt-6 flex items-center gap-2.5">
              <span className="card-stamp shrink-0">
                <KindIcon kind={event.kind} className="size-[16px]" />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--card-ink-2)] card-press">
                  {KIND_LABELS[event.kind] ?? "Evento"}
                  {event.status === "closed" ? " · cerrado" : ""}
                </div>
                {dates ? <div className="tnum mt-0.5 text-[13px] text-[var(--card-ink-3)]">{dates}</div> : null}
              </div>
            </div>

            <ViewTransition name={titleVT(event.id)} share="title-morph" default="none">
              <h1 className="display card-press mt-4 w-fit max-w-full text-balance text-[clamp(34px,10cqi,58px)] font-[560] leading-[0.98]">
                {event.name}
              </h1>
            </ViewTransition>

            {event.placeName || event.address ? (
              <p className="mt-2.5 flex items-start gap-1.5 text-[14px] text-[var(--card-ink-2)] card-press">
                <IconPin className="mt-[3px] size-4 shrink-0 opacity-80" />
                <span>
                  {event.placeName}
                  {event.placeName && event.address ? <span className="opacity-60"> · </span> : null}
                  {event.address ? <span className="text-[var(--card-ink-3)]">{event.address}</span> : null}
                </span>
              </p>
            ) : null}

            {event.members.length ? (
              <div className="mt-4 flex items-center gap-2.5">
                <AvatarStack people={event.members} max={6} size={30} ring="var(--c1)" />
                <span className="text-[13px] font-medium text-[var(--card-ink-2)]">
                  {event.memberCount} {event.memberCount === 1 ? "persona" : "personas"}
                </span>
              </div>
            ) : null}

            <div className="mt-auto pt-7">
              <div className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--card-ink-3)]">Gastado</div>
                  <div className="display card-press mt-1 text-[clamp(34px,9cqi,52px)] font-[520] leading-none">
                    <Money cents={event.totalCents} currency={event.currency} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--card-ink-3)]">Tu saldo</div>
                  <div className="mt-1.5">
                    <CardBalance netCents={event.myNetCents} currency={event.currency} />
                  </div>
                </div>
              </div>

              {budget != null ? (
                <div className="mt-5">
                  <div className="flex items-baseline justify-between text-[12px] font-medium text-[var(--card-ink-2)]">
                    <span>
                      Presupuesto <Money cents={budget} currency={event.currency} plain className="font-semibold" />
                    </span>
                    <span className="tnum">
                      {over ? (
                        <>
                          te pasaste por <Money cents={event.totalCents - budget} plain className="font-semibold" />
                        </>
                      ) : (
                        <>
                          quedan <Money cents={budget - event.totalCents} plain className="font-semibold" />
                        </>
                      )}
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--card-chip)] shadow-[inset_0_1px_2px_rgb(0_0_0/0.25)]"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(used * 100)}
                    aria-label="Presupuesto usado"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, used * 100)}%`,
                        background: over ? "#ff8a6a" : "var(--card-ink)",
                        boxShadow: "inset 0 1px 0 rgb(255 255 255 / .35)",
                      }}
                    />
                  </div>
                </div>
              ) : null}
              {children}
            </div>
          </div>
        </div>
      </ViewTransition>
    </header>
  );
}
