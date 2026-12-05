"use client";
import { useState } from "react";
import type { EventDetailDTO, MemberDTO } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { IconLink, IconMail, IconPlus, IconTrash } from "@/components/ui/icons";
import { SectionHeading } from "./bits";
import { copyText, errorText, request } from "./client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_FMT = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" });

function status(m: MemberDTO): { text: string; tone: "favor" | "contra" | "even" } {
  if (m.isOwner) return { text: "Creador", tone: "even" };
  if (m.hasAccount) return { text: "Ya entró", tone: "favor" };
  if (m.invitedAt) return { text: `Invitación enviada · ${DATE_FMT.format(new Date(m.invitedAt)).replace(".", "")}`, tone: "even" };
  return { text: "Correo sin enviar", tone: "contra" };
}

export function PeopleSection({
  event,
  canEdit,
  onChange,
}: {
  event: EventDetailDTO;
  canEdit: boolean;
  onChange: (dto: EventDetailDTO | ((e: EventDetailDTO) => EventDetailDTO)) => void;
}) {
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [removing, setRemoving] = useState<MemberDTO | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const unsent = event.membersFull.filter((m) => !m.isOwner && !m.hasAccount && !m.invitedAt).length;

  async function copy(m: MemberDTO) {
    if (!m.inviteUrl) return;
    const ok = await copyText(m.inviteUrl);
    toast(ok ? `Link de ${m.name.split(/\s+/)[0]} copiado. Pégalo en WhatsApp o donde quieras.` : "No se pudo copiar. Mantén presionado el link para copiarlo.", {
      tone: ok ? "success" : "error",
    });
  }

  async function resend(m: MemberDTO) {
    setBusy(m.id);
    try {
      const r = await request<{ sent: boolean; inviteUrl: string }>(`/api/events/${event.id}/members/${m.id}/resend`, "POST");
      if (r.sent) {
        toast(`Le reenviamos la invitación a ${m.email}.`, { tone: "success" });
        onChange((e) => ({ ...e, membersFull: e.membersFull.map((x) => (x.id === m.id ? { ...x, invitedAt: new Date().toISOString() } : x)) }));
      } else {
        toast("No se pudo mandar el correo. Copia el link y compártelo tú.", { tone: "error", ms: 5000 });
      }
    } catch (e) {
      toast(errorText(e), { tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="personas-title">
      <SectionHeading
        id="personas-title"
        title="Personas"
        count={event.membersFull.length}
        aside={
          canEdit ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<IconPlus />}
              onClick={() => {
                setAddKey((k) => k + 1);
                setAdding(true);
              }}
            >
              Agregar
            </Button>
          ) : null
        }
      />
      {canEdit && unsent > 0 ? (
        <Notice tone="info" className="mb-3">
          {unsent === 1 ? "Hay 1 invitación" : `Hay ${unsent} invitaciones`} sin enviar por correo (no hay servidor de correo configurado o falló el envío). Copia el link{" "}
          <IconLink className="inline size-4 -translate-y-px" /> y mándaselo tú.
        </Notice>
      ) : null}
      <ul className="tile divide-y divide-line overflow-hidden">
        {event.membersFull.map((m) => {
          const st = status(m);
          const isMe = m.id === event.myMemberId;
          return (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar name={m.name} size={38} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-ink">
                  {m.name}
                  {isMe ? <span className="font-normal text-muted"> (tú)</span> : null}
                </div>
                {canEdit || isMe ? <div className="truncate text-[12.5px] text-muted">{m.email}</div> : null}
                <span className="pill mt-1 !h-5 !px-2 !text-[11px]" data-tone={st.tone === "even" ? undefined : st.tone}>
                  {st.text}
                </span>
              </div>
              {canEdit && !m.isOwner ? (
                <div className="flex shrink-0 items-center gap-0.5">
                  {m.inviteUrl && !m.hasAccount ? (
                    <IconAction label={`Copiar link de invitación de ${m.name}`} onClick={() => copy(m)}>
                      <IconLink className="size-[18px]" />
                    </IconAction>
                  ) : null}
                  <IconAction label={`Reenviar invitación a ${m.name}`} onClick={() => resend(m)} busy={busy === m.id}>
                    <IconMail className="size-[18px]" />
                  </IconAction>
                  <IconAction label={`Quitar a ${m.name}`} onClick={() => setRemoving(m)} danger>
                    <IconTrash className="size-[18px]" />
                  </IconAction>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {canEdit ? (
        <>
          <AddPersonSheet key={addKey} open={adding} onClose={() => setAdding(false)} event={event} onAdded={onChange} />
          <RemoveSheet member={removing} event={event} onClose={() => setRemoving(null)} onRemoved={onChange} />
        </>
      ) : null}
    </section>
  );
}

function IconAction({ label, onClick, children, danger, busy }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={busy}
      className={`relative grid size-9 place-items-center rounded-full transition-colors duration-200 hover:bg-paper-sunk disabled:opacity-50 ${danger ? "text-contra" : "text-ink-2"}`}
    >
      {busy ? <span className="btn-spinner !size-4" aria-hidden /> : children}
    </button>
  );
}

function AddPersonSheet({
  open,
  onClose,
  event,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  event: EventDetailDTO;
  onAdded: (dto: EventDetailDTO) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [added, setAdded] = useState<MemberDTO | null>(null);

  const nameErr = tried && !name.trim() ? "Escribe su nombre." : null;
  const emailErr = tried && !EMAIL_RE.test(email.trim()) ? "Revisa el correo." : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (!name.trim() || !EMAIL_RE.test(email.trim())) return;
    setBusy(true);
    try {
      const dto = await request<EventDetailDTO>(`/api/events/${event.id}/members`, "POST", { name: name.trim(), email: email.trim() });
      onAdded(dto);
      const m = dto.membersFull.find((x) => x.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
      if (m && !m.invitedAt) {
        setAdded(m);
      } else {
        toast(`Listo. Le mandamos la invitación a ${email.trim()}.`, { tone: "success" });
        onClose();
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={added ? `${added.name.split(/\s+/)[0]} ya está en el evento` : "Agregar persona"}
      description={added ? undefined : "Le mandamos un correo con un link para que vea los gastos."}
      footer={
        added ? (
          <Button block size="lg" variant="secondary" onClick={onClose}>
            Listo
          </Button>
        ) : (
          <Button block size="lg" type="submit" form="add-person" loading={busy}>
            Agregar e invitar
          </Button>
        )
      }
    >
      {added ? (
        <div className="space-y-4 pt-1">
          <Notice tone="info">
            No pudimos mandarle el correo (no hay servidor de correo configurado). Copia su link de invitación y mándaselo por WhatsApp o como prefieras.
          </Notice>
          {added.inviteUrl ? (
            <div className="rounded-[16px] bg-paper-sunk p-3 shadow-[inset_0_1px_2px_rgb(40_30_15/0.1)]">
              <p className="break-all font-mono text-[12.5px] leading-relaxed text-ink-2 select-all">{added.inviteUrl}</p>
              <Button
                className="mt-3"
                size="sm"
                icon={<IconLink />}
                onClick={async () => {
                  const ok = await copyText(added.inviteUrl!);
                  toast(ok ? "Link copiado." : "No se pudo copiar; selecciónalo y cópialo a mano.", { tone: ok ? "success" : "error" });
                }}
              >
                Copiar link
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <form id="add-person" onSubmit={submit} noValidate className="space-y-4 pt-1">
          <TextField label="Nombre" placeholder="Ej. Caro Méndez" value={name} onChange={(e) => setName(e.target.value)} error={nameErr} autoComplete="off" maxLength={80} />
          <TextField
            label="Correo"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="off"
            placeholder="caro@ejemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailErr}
          />
          {error ? <Notice>{error}</Notice> : null}
        </form>
      )}
    </Sheet>
  );
}

function RemoveSheet({
  member,
  event,
  onClose,
  onRemoved,
}: {
  member: MemberDTO | null;
  event: EventDetailDTO;
  onClose: () => void;
  onRemoved: (dto: EventDetailDTO) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<MemberDTO | null>(member);
  // Conserva el nombre mientras la hoja se cierra.
  if (member && member !== shown) {
    setShown(member);
    setError(null);
  }

  async function remove() {
    if (!member) return;
    setBusy(true);
    setError(null);
    try {
      const dto = await request<EventDetailDTO>(`/api/events/${event.id}/members/${member.id}`, "DELETE");
      onRemoved(dto);
      toast(`${member.name.split(/\s+/)[0]} ya no está en el evento.`, { tone: "success" });
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={!!member}
      onClose={onClose}
      title={`¿Quitar a ${shown?.name.split(/\s+/)[0] ?? ""}?`}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" size="lg" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" size="lg" className="flex-1" onClick={remove} loading={busy}>
            Quitar
          </Button>
        </div>
      }
    >
      <p className="pt-1 text-[15px] leading-relaxed text-ink-2">
        Ya no podrá ver este evento y su link de invitación dejará de servir. Solo se puede quitar a alguien que no tenga gastos asignados.
      </p>
      {error ? <Notice className="mt-4">{error}</Notice> : null}
    </Sheet>
  );
}
