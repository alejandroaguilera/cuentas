import type { ReactNode } from "react";
import { EventCard } from "../EventCard";
import { Wordmark } from "../Wordmark";
import { DEFAULT_CARD_STYLE } from "@/lib/types";

/** Abanico decorativo de tarjetas (marca de la app en las pantallas de acceso). */
function CardFan() {
  return (
    <div className="pointer-events-none relative mx-auto h-[290px] w-full max-w-[360px] select-none sm:h-[330px] sm:max-w-[420px]" aria-hidden>
      <div className="absolute inset-x-6 top-3 origin-bottom-left rotate-[-9deg] sm:inset-x-8">
        <EventCard
          event={{ name: "Tacos del jueves", kind: "comida", cardStyle: { ...DEFAULT_CARD_STYLE, color: "#d49a2c", texture: "paper", textureIntensity: 60 } }}
          hideMoney
        />
      </div>
      <div className="absolute inset-x-4 top-6 origin-bottom-right rotate-[5deg]">
        <EventCard
          event={{ name: "Nevado de Toluca", kind: "salida", cardStyle: { ...DEFAULT_CARD_STYLE, color: "#21606e", texture: "linen", textureIntensity: 55 } }}
          hideMoney
        />
      </div>
      <div className="absolute inset-x-0 top-12">
        <EventCard
          event={{
            name: "Tulum con las primas",
            kind: "viaje",
            startsAt: "2026-01-12T00:00:00.000Z",
            endsAt: "2026-01-18T00:00:00.000Z",
            totalCents: 4832050,
            myNetCents: 125000,
            members: [
              { id: "a", name: "Paola Ruiz" },
              { id: "b", name: "Mariana Soto" },
              { id: "c", name: "Fer Ibarra" },
            ],
            cardStyle: { ...DEFAULT_CARD_STYLE, texture: "grain", textureIntensity: 55 },
          }}
        />
      </div>
    </div>
  );
}

/** Marco de /entrar, /registro e /invitacion: abanico de tarjetas + panel del formulario. */
export function AuthShell({ title, subtitle, children, art }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode; art?: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 grid-rows-[auto_1fr] px-4 pb-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:grid-rows-1 lg:items-center lg:gap-16">
      <div className="pt-[max(18px,env(safe-area-inset-top))] lg:pt-0">
        <div className="lg:hidden">
          <Wordmark href={null} />
        </div>
        <div className="mt-6 sm:mt-10 lg:mt-0">{art ?? <CardFan />}</div>
      </div>
      <div className="rise mt-10 lg:mt-0">
        <div className="mb-8 hidden lg:block">
          <Wordmark href={null} />
        </div>
        <h1 className="display text-[34px] leading-[1.05] sm:text-[44px]">{title}</h1>
        {subtitle ? <p className="mt-2 text-[15px] leading-relaxed text-muted">{subtitle}</p> : null}
        <div className="mt-7">{children}</div>
      </div>
    </main>
  );
}
