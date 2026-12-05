"use client";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { CardStyle, EventDetailDTO, EventInput, EventKind } from "@/lib/types";
import { KIND_LABELS, normalizeCardStyle } from "@/lib/cardStyle";
import { CardCustomizer } from "@/components/CardCustomizer";
import { Sheet, canAutoFocus } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { TextArea, TextField } from "@/components/ui/Field";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Segmented } from "@/components/ui/Segmented";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { IconTrash, KindIcon } from "@/components/ui/icons";
import { errorText, request } from "./client";

const KINDS: EventKind[] = ["viaje", "salida", "comida", "otro"];
type Tab = "datos" | "tarjeta";

const dayOf = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

/** Editar evento: datos, tarjeta, cerrar/reabrir y eliminar. Instancia nueva por apertura (`key`). */
export function EditEventSheet({
  open,
  onClose,
  event,
  onSaved,
  initialTab = "datos",
  focusAddress = false,
}: {
  open: boolean;
  onClose: () => void;
  event: EventDetailDTO;
  onSaved: (dto: EventDetailDTO) => void;
  initialTab?: Tab;
  focusAddress?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [view, setView] = useState<"edit" | "delete">("edit");
  const [name, setName] = useState(event.name);
  const [kind, setKind] = useState<EventKind>(event.kind);
  const [startsAt, setStartsAt] = useState(dayOf(event.startsAt));
  const [endsAt, setEndsAt] = useState(dayOf(event.endsAt));
  const [placeName, setPlaceName] = useState(event.placeName ?? "");
  const [address, setAddress] = useState(event.address ?? "");
  const [budget, setBudget] = useState<number | null>(event.budgetCents);
  const [description, setDescription] = useState(event.description ?? "");
  const [style, setStyle] = useState<CardStyle>(normalizeCardStyle(event.cardStyle));
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<null | "save" | "status" | "delete">(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const onBusy = useCallback((b: boolean) => setUploading(b), []);

  const dateError = startsAt && endsAt && endsAt < startsAt ? "El fin no puede ser antes del inicio." : null;
  const nameError = !name.trim() ? "Ponle nombre a tu evento." : null;

  async function save() {
    setError(null);
    if (nameError) return setError(nameError);
    if (dateError) return setError(dateError);
    const body: EventInput = {
      name: name.trim(),
      kind,
      description: description.trim() || null,
      startsAt: startsAt || null,
      endsAt: endsAt || null,
      placeName: placeName.trim() || null,
      address: address.trim() || null,
      budgetCents: budget && budget > 0 ? budget : null,
      cardStyle: style,
    };
    setBusy("save");
    try {
      const dto = await request<EventDetailDTO>(`/api/events/${event.id}`, "PATCH", body);
      onSaved(dto);
      toast("Cambios guardados.", { tone: "success" });
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function toggleStatus() {
    setError(null);
    setBusy("status");
    const next = event.status === "open" ? "closed" : "open";
    try {
      const dto = await request<EventDetailDTO>(`/api/events/${event.id}`, "PATCH", { status: next });
      onSaved(dto);
      toast(next === "closed" ? "Evento cerrado." : "Evento reabierto.", { tone: "success" });
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setError(null);
    setBusy("delete");
    try {
      await request(`/api/events/${event.id}`, "DELETE", undefined, "No se pudo eliminar el evento.");
      toast(`Eliminaste “${event.name}”.`, { tone: "success" });
      router.replace("/");
      router.refresh();
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  }

  const canDelete = confirmText.trim().toLowerCase() === event.name.trim().toLowerCase();

  if (view === "delete") {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        title="Eliminar evento"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setView("edit")} disabled={busy === "delete"}>
              Volver
            </Button>
            <Button variant="danger" size="lg" className="flex-1" onClick={remove} loading={busy === "delete"} disabled={!canDelete}>
              Eliminar para siempre
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pt-1">
          <Notice>
            Se borran {event.expenses.length} {event.expenses.length === 1 ? "gasto" : "gastos"}, sus tickets, los pagos registrados y las {event.membersFull.length}{" "}
            personas. Nadie podrá volver a verlo. No se puede deshacer.
          </Notice>
          <TextField
            label={
              <>
                Para confirmar, escribe <b className="text-ink">{event.name}</b>
              </>
            }
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
            placeholder={event.name}
          />
          {error ? <Notice>{error}</Notice> : null}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Editar evento"
      footer={
        <div className="flex items-center gap-3">
          {error ? <p className="field-error !mt-0 min-w-0 flex-1 line-clamp-2">{error}</p> : <span className="flex-1" />}
          <Button size="lg" onClick={save} loading={busy === "save"} disabled={uploading || !!busy} className="min-w-40 shrink-0">
            {uploading ? "Subiendo imagen…" : "Guardar"}
          </Button>
        </div>
      }
    >
      <Segmented
        label="Sección"
        className="mb-5 w-full"
        value={tab}
        onChange={setTab}
        options={[
          { value: "datos", label: "Datos" },
          { value: "tarjeta", label: "Tarjeta" },
        ]}
      />

      <div hidden={tab !== "datos"} className="space-y-5">
        <TextField label="Nombre" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} error={name ? null : nameError} />
        <div>
          <span className="field-label">Tipo</span>
          <Segmented
            label="Tipo de evento"
            className="w-full"
            size="sm"
            value={kind}
            onChange={setKind}
            options={KINDS.map((k) => ({ value: k, label: KIND_LABELS[k], icon: <KindIcon kind={k} className="size-4" /> }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Inicio" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          <TextField label="Fin" type="date" value={endsAt} min={startsAt || undefined} onChange={(e) => setEndsAt(e.target.value)} error={dateError} />
        </div>
        <TextField label="Lugar" placeholder="Ej. Tulum, Quintana Roo" value={placeName} maxLength={160} onChange={(e) => setPlaceName(e.target.value)} />
        <TextField
          label="Dirección"
          placeholder="Calle, número, colonia, ciudad"
          value={address}
          maxLength={300}
          autoFocus={focusAddress && canAutoFocus()}
          onChange={(e) => setAddress(e.target.value)}
          hint="Con esto aparece el mapa y el botón “Cómo llegar”."
        />
        <MoneyInput label="Presupuesto (opcional)" value={budget} onChange={setBudget} hint="Déjalo vacío si no quieren llevar presupuesto." />
        <TextArea label="Notas (opcional)" rows={3} value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />

        <div className="space-y-3 border-t border-line pt-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-ink">{event.status === "open" ? "Cerrar evento" : "Reabrir evento"}</div>
              <p className="text-[13px] text-muted">
                {event.status === "open"
                  ? "Para cuando ya terminó. Se va a “Cerrados” en tu inicio; los pagos se siguen registrando."
                  : "Vuelve a la lista de abiertos para registrar más gastos."}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={toggleStatus} loading={busy === "status"} disabled={!!busy} className="shrink-0">
              {event.status === "open" ? "Cerrar" : "Reabrir"}
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-contra">Eliminar evento</div>
              <p className="text-[13px] text-muted">Borra todo: gastos, tickets y personas.</p>
            </div>
            <Button variant="ghost" size="sm" icon={<IconTrash />} className="shrink-0 !text-contra" onClick={() => setView("delete")} disabled={!!busy}>
              Eliminar
            </Button>
          </div>
        </div>
      </div>

      <div hidden={tab !== "tarjeta"}>
        <CardCustomizer
          value={style}
          onChange={setStyle}
          onBusyChange={onBusy}
          preview={{
            name: name.trim() || event.name,
            kind,
            startsAt: startsAt ? new Date(startsAt).toISOString() : null,
            endsAt: endsAt ? new Date(endsAt).toISOString() : null,
            placeName: placeName.trim() || null,
            totalCents: event.totalCents,
            myNetCents: event.myNetCents,
            members: event.members,
            currency: event.currency,
          }}
        />
      </div>
    </Sheet>
  );
}
