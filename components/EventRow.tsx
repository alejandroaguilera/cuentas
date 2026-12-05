import Link from "next/link";
import { ViewTransition } from "react";
import type { EventSummaryDTO } from "@/lib/types";
import { balanceTone, balanceVerb, formatDateRange, KIND_LABELS } from "@/lib/cardStyle";
import { cardSurface, cardVT } from "./EventCard";
import { Money } from "./ui/Money";
import { IconChevronRight } from "./ui/icons";

/**
 * Renglón discreto para eventos cerrados: miniatura de la tarjeta + nombre + saldo final.
 * La miniatura comparte el nombre de view-transition, así que también "se abre" hacia el encabezado.
 */
export function EventRow({ event }: { event: EventSummaryDTO }) {
  const { attrs, layers } = cardSurface(event.cardStyle);
  const dates = formatDateRange(event.startsAt, event.endsAt);
  const tone = balanceTone(event.myNetCents);
  return (
    <Link
      href={`/e/${event.id}`}
      transitionTypes={["card-open"]}
      className="group flex items-center gap-3.5 rounded-[18px] px-2 py-2.5 transition-colors duration-300 ease-[var(--ease-in-out)] hover:bg-surface/70"
    >
      <ViewTransition name={cardVT(event.id)} share="card-morph" default="none">
        <div className="card h-11 w-[70px] shrink-0 [--card-radius:10px]" {...attrs}>
          {layers}
        </div>
      </ViewTransition>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-semibold text-ink">{event.name}</div>
        <div className="truncate text-[13px] text-muted">
          {KIND_LABELS[event.kind]}
          {dates ? ` · ${dates}` : ""}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="display text-[17px] text-ink-2">
          <Money cents={event.totalCents} currency={event.currency} />
        </div>
        <div className={`text-[12px] font-medium ${tone === "favor" ? "text-favor" : tone === "contra" ? "text-contra" : "text-muted"}`}>
          {balanceVerb(event.myNetCents)}
          {tone !== "even" ? (
            <>
              {" "}
              <Money cents={event.myNetCents} abs plain currency={event.currency} />
            </>
          ) : null}
        </div>
      </div>
      <IconChevronRight className="size-4 shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-0.5" />
    </Link>
  );
}
