import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getEventDetail } from "@/lib/data";
import { EventScreen } from "./EventScreen";

// OJO (transición tarjeta ⇄ encabezado): no agregues `loading.tsx` en esta ruta ni envuelvas el
// EventHero en <Suspense>. El morph solo se forma si el encabezado aparece en el MISMO commit
// que la navegación. EventScreen pinta el EventHero de forma síncrona con el DTO del servidor.

const loadEvent = cache((id: string, userId: string) => getEventDetail(id, userId));

export async function generateMetadata({ params }: PageProps<"/e/[id]">): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser(`/e/${id}`);
  const event = await loadEvent(id, user.id);
  return { title: event?.name ?? "Evento" };
}

export default async function EventPage({ params }: PageProps<"/e/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/e/${id}`);
  const event = await loadEvent(id, user.id);
  if (!event) notFound();

  return (
    <main className="flex-1 pb-32 lg:pb-20">
      <EventScreen initial={event} />
    </main>
  );
}
