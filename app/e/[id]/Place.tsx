import type { EventDetailDTO } from "@/lib/types";
import { cardSurface } from "@/components/EventCard";
import { Button } from "@/components/ui/Button";
import { IconDirections, IconPin, IconPlus } from "@/components/ui/icons";
import { SectionHeading } from "./bits";

/** Lugar: mapa de Google Maps embebido (sin API key) enmarcado como tarjeta, y "Cómo llegar". */
export function PlaceSection({ event, canEdit, onAddAddress }: { event: EventDetailDTO; canEdit: boolean; onAddAddress: () => void }) {
  const { attrs, layers } = cardSurface(event.cardStyle);
  // La dirección manda; si solo hay nombre del lugar, también sirve para ubicarlo.
  const query = event.address?.trim() || event.placeName?.trim() || null;
  const q = query ? encodeURIComponent(query) : null;

  return (
    <section aria-labelledby="lugar-title">
      <SectionHeading id="lugar-title" title="Lugar" />
      {q ? (
        <div className="card p-[7px] [--card-radius:26px]" {...attrs}>
          {layers}
          <div className="card-content">
            <div className="overflow-hidden rounded-[20px] bg-paper-sunk shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12),0_1px_0_var(--card-chip-edge)]">
              <iframe
                title={`Mapa de ${event.placeName ?? event.address}`}
                src={`https://www.google.com/maps?q=${q}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="block h-[220px] w-full border-0 sm:h-[260px]"
              />
            </div>
            <div className="flex items-end justify-between gap-3 px-3 pb-2.5 pt-3">
              <div className="min-w-0 text-[var(--card-ink)]">
                {event.placeName ? <div className="card-press truncate text-[16px] font-semibold">{event.placeName}</div> : null}
                {event.address ? <div className="line-clamp-2 text-[13px] leading-snug text-[var(--card-ink-2)]">{event.address}</div> : null}
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${q}`}
                target="_blank"
                rel="noreferrer"
                className="card-pill shrink-0 !px-3.5 !py-2 text-[14px] font-semibold text-[var(--card-ink)]"
              >
                <IconDirections className="size-[18px]" /> Cómo llegar
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-[22px] border-[1.5px] border-dashed border-line-strong px-5 py-8 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-paper-sunk text-ink-2 shadow-[inset_0_1px_2px_rgb(40_30_15/0.12)]">
            <IconPin className="size-5" />
          </span>
          <p className="mt-3 text-[15px] font-semibold text-ink">Todavía no hay dirección</p>
          <p className="mt-1 max-w-xs text-[14px] text-muted">
            {canEdit ? "Agrégala y aquí aparecerá el mapa con el botón para llegar." : "Cuando se agregue, aquí verás el mapa y cómo llegar."}
          </p>
          {canEdit ? (
            <Button className="mt-4" size="sm" variant="secondary" icon={<IconPlus />} onClick={onAddAddress}>
              Agregar dirección
            </Button>
          ) : null}
        </div>
      )}
    </section>
  );
}
