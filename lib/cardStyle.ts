// Helpers de presentación (cliente y servidor) para tarjetas, fechas y saldos.
// Sin dependencias de servidor: se puede importar desde componentes "use client".
import { DEFAULT_CARD_STYLE, type CardImageBlend, type CardStyle, type CardTexture, type EventKind } from "./types";

/** Paleta curada para el personalizador. El primero es el default de la app. */
export const CARD_PALETTE: { name: string; hex: string }[] = [
  { name: "Pino", hex: "#1f3a34" },
  { name: "Noche", hex: "#1b2536" },
  { name: "Laguna", hex: "#21606e" },
  { name: "Agave", hex: "#6c8b6e" },
  { name: "Jade", hex: "#3d8b78" },
  { name: "Cielo", hex: "#9fc2d4" },
  { name: "Arena", hex: "#e4d3b5" },
  { name: "Ocre", hex: "#d49a2c" },
  { name: "Mandarina", hex: "#e2733a" },
  { name: "Terracota", hex: "#a9482c" },
  { name: "Bugambilia", hex: "#b23a6b" },
  { name: "Ciruela", hex: "#45273f" },
  { name: "Carbón", hex: "#252321" },
  { name: "Hueso", hex: "#efe8db" },
];

export const TEXTURES: { value: CardTexture; label: string }[] = [
  { value: "none", label: "Lisa" },
  { value: "grain", label: "Grano" },
  { value: "paper", label: "Papel" },
  { value: "linen", label: "Lino" },
  { value: "mesh", label: "Malla" },
];

export const IMAGE_BLENDS: { value: CardImageBlend; label: string }[] = [
  { value: "fade-left", label: "Derecha" },
  { value: "fade-right", label: "Izquierda" },
  { value: "fade-bottom", label: "Arriba" },
  { value: "soft", label: "Teñida" },
  { value: "full", label: "Completa" },
];

export const KIND_LABELS: Record<EventKind, string> = {
  viaje: "Viaje",
  salida: "Salida",
  comida: "Comida",
  otro: "Otro",
};

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHex(v: unknown): v is string {
  return typeof v === "string" && HEX_RE.test(v.trim());
}

export function normalizeHex(v: string): string {
  let h = v.trim().replace("#", "").toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return `#${h}`;
}

const clamp = (n: unknown, lo: number, hi: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

/** Mezcla con el default y sanea valores raros que vengan de la base. */
export function normalizeCardStyle(s?: Partial<CardStyle> | null): CardStyle {
  const v = { ...DEFAULT_CARD_STYLE, ...(s ?? {}) };
  return {
    color: isHex(v.color) ? normalizeHex(v.color) : DEFAULT_CARD_STYLE.color,
    color2: isHex(v.color2) ? normalizeHex(v.color2) : null,
    texture: TEXTURES.some((t) => t.value === v.texture) ? v.texture : DEFAULT_CARD_STYLE.texture,
    textureIntensity: clamp(v.textureIntensity, 0, 100, DEFAULT_CARD_STYLE.textureIntensity),
    imageId: typeof v.imageId === "string" && v.imageId ? v.imageId : null,
    imageBlend: IMAGE_BLENDS.some((b) => b.value === v.imageBlend) ? v.imageBlend : DEFAULT_CARD_STYLE.imageBlend,
    imageOpacity: clamp(v.imageOpacity, 0, 100, DEFAULT_CARD_STYLE.imageOpacity),
  };
}

export function imageUrl(id: string) {
  return `/api/images/${encodeURIComponent(id)}`;
}

function rgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex).slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminancia relativa WCAG (0 = negro, 1 = blanco). */
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const INK_LIGHT = luminance("#fbf6ec");
const INK_DARK = luminance("#1d1a16");

/**
 * Tono del texto sobre la tarjeta: "light" (texto claro) o "dark" (texto oscuro).
 * Con degradado elige el que mejor contraste tenga en el peor de los dos colores.
 */
export function cardTone(style: Pick<CardStyle, "color" | "color2">): "light" | "dark" {
  const ls = [luminance(style.color), ...(style.color2 ? [luminance(style.color2)] : [])];
  const worstLight = Math.min(...ls.map((l) => contrast(l, INK_LIGHT)));
  const worstDark = Math.min(...ls.map((l) => contrast(l, INK_DARK)));
  // Leve preferencia por texto claro: se ve más "premium" en colores medios.
  return worstLight * 1.15 >= worstDark ? "light" : "dark";
}

// ---- Fechas ----

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function parts(iso: string) {
  const d = new Date(iso);
  // Las fechas del evento son "de calendario": se leen en UTC para no correrse un día.
  return { d: d.getUTCDate(), m: d.getUTCMonth(), y: d.getUTCFullYear() };
}

/** "12 – 18 ene 2026", "28 dic 2025 – 3 ene 2026", "12 ene 2026" o null. */
export function formatDateRange(startsAt: string | null, endsAt: string | null): string | null {
  if (!startsAt && !endsAt) return null;
  const a = parts((startsAt ?? endsAt)!);
  if (!startsAt || !endsAt) return `${a.d} ${MONTHS[a.m]} ${a.y}`;
  const b = parts(endsAt);
  if (a.y === b.y && a.m === b.m && a.d === b.d) return `${a.d} ${MONTHS[a.m]} ${a.y}`;
  if (a.y === b.y && a.m === b.m) return `${a.d} – ${b.d} ${MONTHS[b.m]} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${MONTHS[a.m]} – ${b.d} ${MONTHS[b.m]} ${b.y}`;
  return `${a.d} ${MONTHS[a.m]} ${a.y} – ${b.d} ${MONTHS[b.m]} ${b.y}`;
}

// ---- Saldos ----

export type BalanceTone = "favor" | "contra" | "even";

export function balanceTone(netCents: number): BalanceTone {
  return netCents > 0 ? "favor" : netCents < 0 ? "contra" : "even";
}

/** Prefijo de la frase de saldo: "te deben" / "debes" / "a mano" (el monto va aparte). */
export function balanceVerb(netCents: number) {
  return netCents > 0 ? "te deben" : netCents < 0 ? "debes" : "a mano";
}
