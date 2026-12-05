import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { computeBalances } from "./money";
import { inviteUrl } from "./email";
import {
  DEFAULT_CARD_STYLE,
  type CardImageBlend,
  type CardStyle,
  type CardTexture,
  type EventDetailDTO,
  type EventKind,
  type EventSummaryDTO,
  type ExpenseDTO,
  type ExpenseLogDTO,
  type InvitationDTO,
  type MemberDTO,
  type SplitMode,
} from "./types";

const TEXTURES: CardTexture[] = ["none", "grain", "paper", "linen", "mesh"];
const BLENDS: CardImageBlend[] = ["fade-left", "fade-right", "fade-bottom", "soft", "full"];
const KINDS: EventKind[] = ["viaje", "salida", "comida", "otro"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const IMAGE_ID = /^[0-9a-f]{32}$/;

const clamp = (n: unknown, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : fallback;

/** Mezcla lo guardado en Event.cardStyle con DEFAULT_CARD_STYLE, descartando valores inválidos. */
export function toCardStyle(raw: Prisma.JsonValue | null | undefined): CardStyle {
  const s = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_CARD_STYLE;
  return {
    color: typeof s.color === "string" && HEX.test(s.color) ? s.color : d.color,
    color2: typeof s.color2 === "string" && HEX.test(s.color2) ? s.color2 : null,
    texture: TEXTURES.includes(s.texture as CardTexture) ? (s.texture as CardTexture) : d.texture,
    textureIntensity: clamp(s.textureIntensity, d.textureIntensity),
    imageId: typeof s.imageId === "string" && IMAGE_ID.test(s.imageId) ? s.imageId : null,
    imageBlend: BLENDS.includes(s.imageBlend as CardImageBlend) ? (s.imageBlend as CardImageBlend) : d.imageBlend,
    imageOpacity: clamp(s.imageOpacity, d.imageOpacity),
  };
}

const asKind = (k: string): EventKind => (KINDS.includes(k as EventKind) ? (k as EventKind) : "otro");
const iso = (d: Date | null) => (d ? d.toISOString() : null);

const balanceExpenseSelect = {
  paidById: true,
  amountCents: true,
  shares: { select: { memberId: true, amountCents: true, paidCents: true, percentBp: true } },
} satisfies Prisma.ExpenseSelect;

type EventForSummary = {
  id: string;
  name: string;
  kind: string;
  status: string;
  startsAt: Date | null;
  endsAt: Date | null;
  placeName: string | null;
  address: string | null;
  currency: string;
  budgetCents: number | null;
  cardStyle: Prisma.JsonValue;
  ownerId: string;
  members: { id: string; name: string; userId: string | null; isOwner: boolean }[];
  expenses: { paidById: string; amountCents: number; shares: { memberId: string; amountCents: number; paidCents: number; percentBp: number | null }[] }[];
};

function toSummary(e: EventForSummary, userId: string): EventSummaryDTO {
  const isOwner = e.ownerId === userId;
  const me =
    (isOwner ? e.members.find((m) => m.isOwner) : undefined) ?? e.members.find((m) => m.userId === userId) ?? null;
  const balances = computeBalances(
    e.members.map((m) => m.id),
    e.expenses,
  );
  const mine = me ? balances.find((b) => b.memberId === me.id) : undefined;
  return {
    id: e.id,
    name: e.name,
    kind: asKind(e.kind),
    status: e.status === "closed" ? "closed" : "open",
    startsAt: iso(e.startsAt),
    endsAt: iso(e.endsAt),
    placeName: e.placeName,
    address: e.address,
    currency: e.currency,
    budgetCents: e.budgetCents,
    totalCents: e.expenses.reduce((a, x) => a + x.amountCents, 0),
    cardStyle: toCardStyle(e.cardStyle),
    isOwner,
    myMemberId: me?.id ?? "",
    myNetCents: mine?.netCents ?? 0,
    memberCount: e.members.length,
    members: e.members.map((m) => ({ id: m.id, name: m.name })),
  };
}

const accessWhere = (userId: string): Prisma.EventWhereInput => ({
  OR: [{ ownerId: userId }, { members: { some: { userId } } }],
});

// Creador primero, luego en orden de alta.
const memberOrder: Prisma.MemberOrderByWithRelationInput[] = [{ isOwner: "desc" }, { createdAt: "asc" }];

/** Eventos donde el usuario es creador o miembro ligado. Abiertos primero, luego los más recientes. */
export async function listEvents(userId: string): Promise<EventSummaryDTO[]> {
  const events = await prisma.event.findMany({
    where: accessWhere(userId),
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      kind: true,
      status: true,
      startsAt: true,
      endsAt: true,
      placeName: true,
      address: true,
      currency: true,
      budgetCents: true,
      cardStyle: true,
      ownerId: true,
      createdAt: true,
      members: { select: { id: true, name: true, userId: true, isOwner: true }, orderBy: memberOrder },
      expenses: { select: balanceExpenseSelect },
    },
  });
  const rank = (s: string) => (s === "closed" ? 1 : 0);
  return events
    .sort((a, b) => rank(a.status) - rank(b.status) || b.createdAt.getTime() - a.createdAt.getTime())
    .map((e) => toSummary(e, userId));
}

function toLog(l: { id: string; action: string; actorName: string; createdAt: Date; changes: unknown }): ExpenseLogDTO {
  return {
    id: l.id,
    action: (["created", "edited", "paid", "deleted"].includes(l.action) ? l.action : "edited") as ExpenseLogDTO["action"],
    actorName: l.actorName,
    at: l.createdAt.toISOString(),
    changes: Array.isArray(l.changes) ? l.changes.filter((c): c is string => typeof c === "string") : [],
  };
}

/** Detalle completo del evento, o null si no existe o el usuario no tiene acceso. */
export async function getEventDetail(eventId: string, userId: string): Promise<EventDetailDTO | null> {
  if (!eventId) return null;
  const e = await prisma.event.findFirst({
    where: { id: eventId, ...accessWhere(userId) },
    include: {
      owner: { select: { name: true } },
      members: { orderBy: memberOrder },
      logs: { where: { action: "deleted" }, orderBy: { createdAt: "desc" }, take: 50 },
      expenses: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        include: {
          shares: { select: { memberId: true, amountCents: true, originalCents: true, percentBp: true, paidCents: true } },
          receipts: { select: { id: true }, orderBy: { createdAt: "asc" } },
          logs: { orderBy: { createdAt: "desc" } },
        },
      },
    },
  });
  if (!e) return null;

  const isOwner = e.ownerId === userId;
  const memberIndex = new Map(e.members.map((m, i) => [m.id, i]));

  const myMemberId = (isOwner ? e.members.find((m) => m.isOwner) : undefined)?.id ?? e.members.find((m) => m.userId === userId)?.id ?? null;
  const expenses: ExpenseDTO[] = e.expenses.map((x) => ({
    id: x.id,
    title: x.title,
    notes: x.notes,
    amountCents: x.amountCents,
    date: x.date.toISOString(),
    paidById: x.paidById,
    splitMode: (["equal", "percent", "amount"].includes(x.splitMode) ? x.splitMode : "equal") as SplitMode,
    shares: [...x.shares]
      .sort((a, b) => (memberIndex.get(a.memberId) ?? 0) - (memberIndex.get(b.memberId) ?? 0))
      .map((s) => ({ memberId: s.memberId, amountCents: s.amountCents, originalCents: s.originalCents, percentBp: s.percentBp, paidCents: s.paidCents })),
    receiptImageIds: x.receipts.map((r) => r.id),
    currency: x.currency === "USD" ? "USD" : "MXN",
    originalAmountCents: x.originalAmountCents,
    fxRate: x.fxRate,
    history: x.logs.map(toLog),
    createdById: x.createdById,
    canManage: isOwner || (myMemberId !== null && (x.createdById === myMemberId || x.paidById === myMemberId)),
    canSettle: isOwner || (myMemberId !== null && (x.createdById === myMemberId || x.paidById === myMemberId)),
  }));

  const membersFull: MemberDTO[] = e.members.map((m) => {
    const dto: MemberDTO = {
      id: m.id,
      name: m.name,
      email: m.email,
      isOwner: m.isOwner,
      hasAccount: m.userId !== null,
      invitedAt: iso(m.invitedAt),
      joinedAt: iso(m.joinedAt),
    };
    if (isOwner && !m.isOwner) dto.inviteUrl = inviteUrl(m.inviteToken);
    return dto;
  });

  const summary = toSummary(e, userId);
  return {
    ...summary,
    description: e.description,
    ownerName: e.owner.name,
    membersFull,
    expenses,
    deletedLog: e.logs.map((l) => ({ ...toLog(l), expenseTitle: l.expenseTitle })),
    balances: computeBalances(
      e.members.map((m) => m.id),
      expenses,
    ),
  };
}

/** Datos públicos de una invitación (para la página /invitacion/<token>). */
export async function getInvitation(token: string): Promise<InvitationDTO | null> {
  if (!token || token.length > 200) return null;
  const m = await prisma.member.findUnique({
    where: { inviteToken: token },
    include: { event: { select: { id: true, name: true, kind: true, cardStyle: true, owner: { select: { name: true } } } } },
  });
  if (!m || m.isOwner) return null;
  const account = m.userId
    ? true
    : (await prisma.user.findUnique({ where: { email: m.email }, select: { id: true } })) !== null;
  return {
    eventId: m.event.id,
    eventName: m.event.name,
    kind: asKind(m.event.kind),
    cardStyle: toCardStyle(m.event.cardStyle),
    inviterName: m.event.owner.name,
    memberName: m.name,
    email: m.email,
    accountExists: account,
  };
}
