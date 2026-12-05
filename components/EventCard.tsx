import Link from "next/link";
import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import type { CardStyle, EventSummaryDTO } from "@/lib/types";
import {
  KIND_LABELS,
  balanceTone,
  balanceVerb,
  cardTone,
  formatDateRange,
  imageUrl,
  normalizeCardStyle,
} from "@/lib/cardStyle";
import { AvatarStack } from "./ui/Avatar";
import { Money } from "./ui/Money";
import { KindIcon, IconPin } from "./ui/icons";

/** Lo mínimo para pintar una tarjeta (sirve para previsualizar un evento que aún no existe). */
export type CardEvent = Pick<EventSummaryDTO, "name" | "kind"> & {
  cardStyle?: Partial<CardStyle> | null;
} & Partial<
    Pick<
      EventSummaryDTO,
      "id" | "status" | "startsAt" | "endsAt" | "placeName" | "currency" | "totalCents" | "myNetCents" | "members" | "memberCount"
    >
  >;

/** Nombres de view-transition compartidos entre la tarjeta (home) y el encabezado (/e/[id]). */
export const cardVT = (id: string) => `card-${id}`;
export const titleVT = (id: string) => `card-title-${id}`;

const TEXTURE_GAIN: Record<CardStyle["texture"], number> = { none: 0, grain: 0.6, paper: 0.8, linen: 0.7, mesh: 0.55 };

/**
 * Props visuales comunes de una superficie de tarjeta (las usa también EventHero).
 * Devuelve atributos para el div `.card` y las capas que van dentro.
 */
export function cardSurface(styleIn?: Partial<CardStyle> | null, opts?: { imageSrc?: string | null }) {
  const s = normalizeCardStyle(styleIn);
  const src = opts?.imageSrc ?? (s.imageId ? imageUrl(s.imageId) : null);
  const tone = cardTone(s);
  const style = {
    "--c1": s.color,
    ...(s.color2 ? { "--c2": s.color2 } : {}),
    "--tex-o": ((s.textureIntensity / 100) * TEXTURE_GAIN[s.texture]).toFixed(3),
    "--img-o": (s.imageOpacity / 100).toFixed(3),
  } as CSSProperties;
  const attrs = {
    "data-tone": tone,
    "data-texture": s.texture,
    "data-blend": s.imageBlend,
    "data-has-image": src ? "" : undefined,
    style,
  };
  const layers = (
    <>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagen del usuario servida por /api/images
        <img className="card-img" src={src} alt="" draggable={false} decoding="async" />
      ) : null}
      <div className="card-layer card-veil" aria-hidden />
      <div className="card-layer card-texture" aria-hidden />
      <div className="card-layer card-light" aria-hidden />
      <div className="card-layer card-bevel" aria-hidden />
    </>
  );
  return { style: s, tone, attrs, layers };
}

/** Píldora de saldo sobre la tarjeta: "● te deben $1,250". */
export function CardBalance({ netCents, currency = "MXN", className = "" }: { netCents: number; currency?: string; className?: string }) {
  const tone = balanceTone(netCents);
  return (
    <span className={`card-pill card-meta font-semibold ${className}`}>
      <span className="card-dot" data-tone={tone} aria-hidden />
      <span>{balanceVerb(netCents)}</span>
      {tone !== "even" ? <Money cents={netCents} abs currency={currency} plain className="font-bold" /> : null}
    </span>
  );
}

type Props = {
  event: CardEvent;
  /** Si existe, la tarjeta es un enlace que "se abre" hacia esa ruta (normalmente `/e/<id>`). */
  href?: string;
  /** Activa la transición compartida tarjeta → encabezado. Por defecto: sí, si hay `id` y `href`. */
  morph?: boolean;
  /** Más discreta (eventos cerrados). */
  muted?: boolean;
  /** Oculta total/saldo (p. ej. en la invitación). */
  hideMoney?: boolean;
  /** Contenido extra en la esquina inferior derecha en lugar del saldo. */
  footerSlot?: ReactNode;
  /** Fuente de imagen alterna (blob local mientras se sube, o muestras de /dev). Gana sobre cardStyle.imageId. */
  imageSrc?: string | null;
  className?: string;
};

/**
 * La tarjeta de un evento. Componente de servidor o cliente (sin hooks).
 *   <EventCard event={summary} href={`/e/${summary.id}`} />
 *   <EventCard event={{ name, kind, cardStyle }} />   ← vista previa
 */
export function EventCard({ event, href, morph, muted, hideMoney, footerSlot, imageSrc, className = "" }: Props) {
  const { attrs, layers } = cardSurface(event.cardStyle, { imageSrc });
  const dates = formatDateRange(event.startsAt ?? null, event.endsAt ?? null);
  const people = event.members ?? [];
  const doMorph = (morph ?? (!!href && !!event.id)) && !!event.id;
  const closed = event.status === "closed";

  const title = (
    <h3 className="card-title display card-press line-clamp-2 w-fit max-w-full font-[560] text-balance">
      {event.name || "Sin nombre"}
    </h3>
  );

  const card = (
    <div
      className={`card aspect-[1.6/1] min-h-[208px] w-full ${className}`}
      data-muted={muted ? "" : undefined}
      {...attrs}
    >
      {layers}
      <div className="card-content flex h-full flex-col justify-between p-[clamp(16px,5.4cqi,26px)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="card-stamp shrink-0">
              <KindIcon kind={event.kind} className="size-[16px]" />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="card-meta font-semibold uppercase tracking-[0.14em] text-[var(--card-ink-2)] card-press">
                {KIND_LABELS[event.kind] ?? "Evento"}
                {closed ? " · cerrado" : ""}
              </div>
              {dates ? <div className="card-meta tnum mt-0.5 truncate text-[var(--card-ink-3)]">{dates}</div> : null}
            </div>
          </div>
          {people.length > 0 ? (
            <AvatarStack people={people} max={4} size={26} ring="var(--c1)" className="shrink-0 pt-0.5" />
          ) : null}
        </div>

        <div className="mt-3 min-w-0">
          {doMorph ? (
            <ViewTransition name={titleVT(event.id!)} share="title-morph" default="none">
              {title}
            </ViewTransition>
          ) : (
            title
          )}
          {event.placeName ? (
            <p className="card-meta mt-1.5 flex items-center gap-1 truncate text-[var(--card-ink-2)] card-press">
              <IconPin className="size-[1.1em] shrink-0 opacity-80" />
              <span className="truncate">{event.placeName}</span>
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex items-end justify-between gap-3">
          {!hideMoney && event.totalCents != null ? (
            <div className="min-w-0">
              <div className="card-meta text-[0.78em] font-semibold uppercase tracking-[0.16em] text-[var(--card-ink-3)]">Gastado</div>
              <div className="card-amount display card-press mt-1 font-[520]">
                <Money cents={event.totalCents} currency={event.currency} />
              </div>
            </div>
          ) : (
            <span />
          )}
          {footerSlot ??
            (!hideMoney && event.myNetCents != null ? <CardBalance netCents={event.myNetCents} currency={event.currency} /> : null)}
        </div>
      </div>
    </div>
  );

  const wrapped = doMorph ? (
    <ViewTransition name={cardVT(event.id!)} share="card-morph" default="none">
      {card}
    </ViewTransition>
  ) : (
    card
  );

  if (!href) return wrapped;
  return (
    <Link
      href={href}
      className="card-link"
      transitionTypes={["card-open"]}
      aria-label={`Abrir ${event.name}`}
    >
      {wrapped}
    </Link>
  );
}
