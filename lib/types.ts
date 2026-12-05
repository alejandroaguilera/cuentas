// Contrato compartido entre servidor y cliente. Todo el dinero viaja en centavos (enteros).

export type EventKind = "viaje" | "salida" | "comida" | "otro";
export type SplitMode = "equal" | "percent" | "amount";

export type CardTexture = "none" | "grain" | "paper" | "linen" | "mesh";
export type CardImageBlend = "fade-left" | "fade-right" | "fade-bottom" | "soft" | "full";

// Se guarda tal cual en Event.cardStyle (JSON). Todos los campos son opcionales: ver DEFAULT_CARD_STYLE.
export type CardStyle = {
  color: string; // hex, color base de la tarjeta
  color2?: string | null; // si existe, degradado color → color2
  texture: CardTexture;
  textureIntensity: number; // 0–100
  imageId?: string | null; // Image.id, se sirve en /api/images/<id>
  imageBlend: CardImageBlend; // cómo se funde la imagen con el fondo
  imageOpacity: number; // 0–100
};

export const DEFAULT_CARD_STYLE: CardStyle = {
  color: "#1f3a34",
  color2: null,
  texture: "grain",
  textureIntensity: 45,
  imageId: null,
  imageBlend: "fade-left",
  imageOpacity: 80,
};

export type SessionUser = { id: string; name: string; email: string };

export type MemberDTO = {
  id: string;
  name: string;
  email: string;
  isOwner: boolean;
  hasAccount: boolean; // ya aceptó / está ligado a un usuario
  invitedAt: string | null; // ISO; null = el correo no se pudo enviar todavía
  joinedAt: string | null;
  inviteUrl?: string; // solo se manda al creador del evento
};

export type ShareDTO = {
  memberId: string;
  amountCents: number; // MXN
  originalCents: number | null; // en la moneda capturada, si no es MXN
  percentBp: number | null;
  paidCents: number;
};

export type ExpenseCurrency = "MXN" | "USD";

export type ExpenseLogDTO = {
  id: string;
  action: "created" | "edited" | "paid" | "deleted";
  actorName: string;
  at: string; // ISO
  changes: string[]; // frases ya redactadas, p. ej. "Monto: $100.00 → $120.00"
};

export type ExpenseDTO = {
  id: string;
  title: string;
  notes: string | null;
  amountCents: number; // siempre MXN (base)
  currency: ExpenseCurrency; // moneda en que se capturó
  originalAmountCents: number | null; // monto capturado si currency != MXN
  fxRate: number | null; // MXN por 1 USD
  history: ExpenseLogDTO[]; // más reciente primero
  date: string; // ISO
  paidById: string; // Member.id
  splitMode: SplitMode;
  shares: ShareDTO[];
  receiptImageIds: string[];
  createdById: string | null; // Member que lo registró
  canManage: boolean; // el usuario actual puede editarlo/borrarlo (creador del evento o quien lo registró)
  canSettle: boolean; // puede registrar pagos (los anteriores, o quien pagó la cuenta)
};

// Saldo de una persona dentro de un evento.
export type MemberBalanceDTO = {
  memberId: string;
  shareCents: number; // lo que le tocó en total
  paidOutCents: number; // lo que puso de su bolsa al pagar cuentas
  owesCents: number; // lo que aún debe a otros
  owedCents: number; // lo que otros aún le deben
  netCents: number; // owedCents - owesCents (positivo = a favor)
};

export type EventSummaryDTO = {
  id: string;
  name: string;
  kind: EventKind;
  status: "open" | "closed";
  startsAt: string | null;
  endsAt: string | null;
  placeName: string | null;
  address: string | null;
  currency: string;
  budgetCents: number | null;
  totalCents: number; // suma de gastos
  cardStyle: CardStyle;
  isOwner: boolean; // el usuario actual es el creador
  myMemberId: string;
  myNetCents: number; // positivo = me deben, negativo = debo
  memberCount: number;
  members: { id: string; name: string }[]; // para avatares
};

export type EventDetailDTO = EventSummaryDTO & {
  description: string | null;
  ownerName: string;
  membersFull: MemberDTO[];
  expenses: ExpenseDTO[]; // más recientes primero
  balances: MemberBalanceDTO[];
  deletedLog: (ExpenseLogDTO & { expenseTitle: string })[]; // gastos borrados, más reciente primero
};

export type InvitationDTO = {
  eventId: string;
  eventName: string;
  kind: EventKind;
  cardStyle: CardStyle;
  inviterName: string;
  memberName: string;
  email: string;
  accountExists: boolean; // true → pedir contraseña existente; false → crear contraseña
};

// ---- Cuerpos de las peticiones ----

export type EventInput = {
  name: string;
  kind?: EventKind;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  budgetCents?: number | null;
  placeName?: string | null;
  address?: string | null;
  status?: "open" | "closed";
  cardStyle?: Partial<CardStyle>;
  members?: { name: string; email: string }[]; // solo al crear
};

export type ExpenseInput = {
  title: string;
  notes?: string | null;
  amountCents: number; // en `currency`
  currency?: ExpenseCurrency; // default MXN
  fxRate?: number; // MXN por 1 USD; si falta y currency = USD, el servidor lo consulta para la fecha del gasto
  date?: string;
  paidById?: string; // default: quien registra
  splitMode: SplitMode;
  // equal: basta memberId · percent: percentBp (suma 10000) · amount: amountCents en `currency` (suma = total)
  shares: { memberId: string; amountCents?: number; percentBp?: number }[];
  receiptImageIds?: string[];
};

export type ApiError = { error: string };
