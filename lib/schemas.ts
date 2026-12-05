import { z } from "zod";
import { MIN_PASSWORD_LENGTH, normalizeEmail } from "./auth";

z.config(z.locales.es());

/** Tope de montos: las columnas son Int de 32 bits (máx. ~21 millones de pesos en centavos). */
export const MAX_CENTS = 2_000_000_000;

const text = (label: string, max: number) =>
  z
    .string({ error: `${label}: debe ser texto.` })
    .trim()
    .min(1, { error: `${label}: no puede quedar vacío.` })
    .max(max, { error: `${label}: máximo ${max} caracteres.` });

/** Texto opcional: "" o null → null. */
const optText = (label: string, max: number) =>
  z
    .string({ error: `${label}: debe ser texto.` })
    .trim()
    .max(max, { error: `${label}: máximo ${max} caracteres.` })
    .nullish()
    .transform((v) => (v ? v : null));

export const emailSchema = z
  .string({ error: "Escribe un correo." })
  .transform(normalizeEmail)
  .pipe(z.email({ error: "Ese correo no es válido." }).max(200, { error: "El correo es demasiado largo." }));

export const passwordSchema = z
  .string({ error: "Escribe una contraseña." })
  .min(MIN_PASSWORD_LENGTH, { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` })
  .max(200, { error: "La contraseña es demasiado larga." });

export const nameSchema = text("Nombre", 80);

const dateish = (label: string) =>
  z
    .string({ error: `${label}: fecha inválida.` })
    .refine((s) => s.length <= 40 && !Number.isNaN(new Date(s).getTime()), { error: `${label}: fecha inválida.` })
    .transform((s) => new Date(s));

const optDate = (label: string) =>
  z
    .union([dateish(label), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" ? null : v));

const cents = (label: string) =>
  z
    .number({ error: `${label}: debe ser un número.` })
    .int({ error: `${label}: debe ser en centavos (entero).` })
    .min(0, { error: `${label}: no puede ser negativo.` })
    .max(MAX_CENTS, { error: `${label}: es demasiado grande.` });

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: "Color inválido (usa #rrggbb)." });
const pct = z.number().int().min(0).max(100);
export const imageIdSchema = z.string().regex(/^[0-9a-f]{32}$/, { error: "Imagen inválida." });

export const cardStyleSchema = z
  .object({
    color: hex,
    color2: hex.nullable(),
    texture: z.enum(["none", "grain", "paper", "linen", "mesh"]),
    textureIntensity: pct,
    imageId: imageIdSchema.nullable(),
    imageBlend: z.enum(["fade-left", "fade-right", "fade-bottom", "soft", "full"]),
    imageOpacity: pct,
  })
  .partial();

export const memberInputSchema = z.object({ name: nameSchema, email: emailSchema });

const eventFields = {
  name: text("Nombre del evento", 120),
  kind: z.enum(["viaje", "salida", "comida", "otro"], { error: "Tipo de evento inválido." }).optional(),
  description: optText("Descripción", 2000),
  startsAt: optDate("Inicio"),
  endsAt: optDate("Fin"),
  budgetCents: cents("Presupuesto").nullish(),
  placeName: optText("Lugar", 160),
  address: optText("Dirección", 300),
  status: z.enum(["open", "closed"], { error: "Estado inválido." }).optional(),
  cardStyle: cardStyleSchema.optional(),
};

export const eventCreateSchema = z.object({
  ...eventFields,
  members: z.array(memberInputSchema).max(50, { error: "Máximo 50 personas por evento." }).optional(),
});

export const eventPatchSchema = z.object(eventFields).partial();

export const expenseSchema = z.object({
  title: text("Título", 120),
  notes: optText("Notas", 1000),
  amountCents: z
    .number({ error: "El monto debe ser un número." })
    .int({ error: "El monto debe ir en centavos (entero)." })
    .max(MAX_CENTS, { error: "El monto es demasiado grande." }),
  currency: z.enum(["MXN", "USD"], { error: "Moneda inválida." }).optional(),
  fxRate: z.number({ error: "Tipo de cambio inválido." }).min(1, { error: "Tipo de cambio inválido." }).max(200, { error: "Tipo de cambio inválido." }).optional(),
  date: dateish("Fecha").optional(),
  paidById: z.string().min(1).max(64).optional(),
  splitMode: z.enum(["equal", "percent", "amount"], { error: "Modo de reparto inválido." }),
  shares: z
    .array(
      z.object({
        memberId: z.string().min(1).max(64),
        amountCents: z.number().int({ error: "Monto inválido." }).optional(),
        percentBp: z.number().int({ error: "Porcentaje inválido." }).optional(),
      }),
    )
    .max(100),
  receiptImageIds: z.array(imageIdSchema).max(10, { error: "Máximo 10 fotos por gasto." }).optional(),
});

export const paidSchema = z.object({
  paidCents: z
    .number({ error: "El pago debe ser un número." })
    .int({ error: "El pago debe ir en centavos (entero)." })
    .min(0, { error: "El pago no puede ser negativo." }),
});
