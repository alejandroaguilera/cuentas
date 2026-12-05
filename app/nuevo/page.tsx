import { requireUser } from "@/lib/auth";
import { NewEventForm } from "./NewEventForm";

export const metadata = { title: "Nuevo evento" };

export default async function NuevoPage() {
  await requireUser("/nuevo");
  return <NewEventForm />;
}
