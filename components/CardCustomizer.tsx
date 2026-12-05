"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CardImageBlend, CardStyle } from "@/lib/types";
import { CARD_PALETTE, IMAGE_BLENDS, TEXTURES, imageUrl, normalizeCardStyle, normalizeHex } from "@/lib/cardStyle";
import { EventCard, type CardEvent } from "./EventCard";
import { Segmented } from "./ui/Segmented";
import { Slider } from "./ui/Slider";
import { Switch } from "./ui/Switch";
import { Button } from "./ui/Button";
import { IconCheck, IconImage, IconTrash, IconUpload } from "./ui/icons";

// ---------- Subida de imagen ----------

/** Redimensiona a máx `max` px por lado y re-codifica a JPEG en el navegador. */
export async function compressImage(file: File, max = 1600, quality = 0.84): Promise<Blob> {
  let source: CanvasImageSource;
  let w: number;
  let h: number;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    source = bmp;
    w = bmp.width;
    h = bmp.height;
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      source = img;
      w = img.naturalWidth;
      h = img.naturalHeight;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }
  const k = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k));
  const ch = Math.max(1, Math.round(h * k));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no pudo procesar la imagen.");
  ctx.fillStyle = "#fff"; // fondo para PNG con transparencia
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, cw, ch);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo comprimir la imagen."))), "image/jpeg", quality),
  );
}

/** Comprime y sube a POST /api/images. Devuelve el id. Reutilizable para tickets (`kind: "receipt"`). */
export async function uploadImage(file: File, kind: "card" | "receipt"): Promise<string> {
  if (!/^image\//.test(file.type)) throw new Error("Ese archivo no es una imagen.");
  const blob = await compressImage(file);
  const fd = new FormData();
  fd.append("file", blob, "imagen.jpg");
  fd.append("kind", kind);
  const res = await fetch("/api/images", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.id) throw new Error(data?.error || "No se pudo subir la imagen. Intenta de nuevo.");
  return data.id as string;
}

// ---------- Piezas ----------

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="py-5 first:pt-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">{title}</h4>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Swatches({ value, onChange, label }: { value: string | null | undefined; onChange: (hex: string) => void; label: string }) {
  const current = value ? normalizeHex(value) : null;
  const inPalette = CARD_PALETTE.some((c) => c.hex === current);
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-8 justify-items-center gap-y-3">
      {CARD_PALETTE.map((c) => {
        const on = c.hex === current;
        return (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={c.name}
            title={c.name}
            onClick={() => onChange(c.hex)}
            className="group relative grid size-9 place-items-center rounded-full transition-transform duration-200 ease-[var(--ease-in-out)] active:scale-90"
            style={{
              background: `radial-gradient(circle at 32% 28%, color-mix(in oklab, ${c.hex} 70%, white), ${c.hex} 55%, color-mix(in oklab, ${c.hex} 80%, black))`,
              boxShadow: on
                ? `0 0 0 2px var(--paper), 0 0 0 4px var(--ink), 0 3px 8px -2px ${c.hex}`
                : `inset 0 1px 0 rgb(255 255 255 / .3), inset 0 -1px 1px rgb(0 0 0 / .2), 0 2px 5px -1px rgb(40 30 15 / .25)`,
            }}
          >
            {on ? (
              <IconCheck className="size-4" style={{ color: isLight(c.hex) ? "#1d1a16" : "#fff" }} strokeWidth={2.6} />
            ) : null}
          </button>
        );
      })}
      {/* Selector libre */}
      <label
        title="Otro color"
        className="relative grid size-9 cursor-pointer place-items-center rounded-full"
        style={{
          background: !inPalette && current ? current : "conic-gradient(from 0deg, #e2733a, #d49a2c, #6c8b6e, #21606e, #1b2536, #b23a6b, #e2733a)",
          boxShadow:
            !inPalette && current
              ? "0 0 0 2px var(--paper), 0 0 0 4px var(--ink)"
              : "inset 0 1px 0 rgb(255 255 255 / .3), 0 2px 5px -1px rgb(40 30 15 / .25)",
        }}
      >
        <span className="sr-only">Otro color</span>
        <span className="grid size-[60%] place-items-center rounded-full bg-surface/90 text-[15px] font-bold leading-none text-ink shadow-sm">+</span>
        <input
          type="color"
          className="absolute inset-0 cursor-pointer opacity-0"
          value={current ?? "#1f3a34"}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Elegir otro color"
        />
      </label>
    </div>
  );
}

function isLight(hex: string) {
  const h = normalizeHex(hex).slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

const BLEND_MASK: Record<CardImageBlend, CSSProperties> = {
  "fade-left": { left: "22%", width: "78%", maskImage: "linear-gradient(to left,#000 30%,transparent)" },
  "fade-right": { width: "78%", maskImage: "linear-gradient(to right,#000 30%,transparent)" },
  "fade-bottom": { height: "82%", maskImage: "linear-gradient(to bottom,#000 25%,transparent)" },
  soft: { mixBlendMode: "luminosity", opacity: 0.75, maskImage: "radial-gradient(130% 120% at 75% 20%,#000 35%,transparent)" },
  full: {},
};

function BlendPicker({
  value,
  onChange,
  color,
  src,
}: {
  value: CardImageBlend;
  onChange: (v: CardImageBlend) => void;
  color: string;
  src: string;
}) {
  return (
    <div role="radiogroup" aria-label="Cómo se funde la imagen" className="grid grid-cols-5 gap-2">
      {IMAGE_BLENDS.map((b) => {
        const on = b.value === value;
        return (
          <button
            key={b.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(b.value)}
            className="group flex flex-col items-center gap-1.5"
          >
            <span
              className="relative block aspect-[1.6/1] w-full overflow-hidden rounded-[9px] transition-[box-shadow,transform] duration-300 ease-[var(--ease-in-out)] group-active:scale-95"
              style={{
                background: color,
                isolation: "isolate",
                boxShadow: on ? "0 0 0 2px var(--paper), 0 0 0 4px var(--ink)" : "inset 0 0 0 1px rgb(0 0 0 / .08), 0 2px 4px rgb(40 30 15 / .15)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={{ ...BLEND_MASK[b.value], WebkitMaskImage: BLEND_MASK[b.value].maskImage }}
              />
            </span>
            <span className={`text-[11px] font-semibold leading-tight ${on ? "text-ink" : "text-muted"}`}>{b.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Componente principal ----------

type Props = {
  value: CardStyle;
  onChange: (next: CardStyle) => void;
  /** Datos para la vista previa (nombre, tipo, fechas…). */
  preview: CardEvent;
  /** Muestra la tarjeta de vista previa arriba (default true). Ponlo en false si la pintas tú aparte. */
  showPreview?: boolean;
  /** Avisa cuando hay una subida en curso (para deshabilitar "Guardar"). */
  onBusyChange?: (busy: boolean) => void;
  className?: string;
};

/**
 * Editor controlado del estilo de la tarjeta, con vista previa en vivo.
 *   const [style, setStyle] = useState<CardStyle>(DEFAULT_CARD_STYLE);
 *   <CardCustomizer value={style} onChange={setStyle} preview={{ name, kind }} />
 * Para editar un evento: value={normalizeCardStyle(event.cardStyle)} y manda el resultado en PATCH.
 */
export function CardCustomizer({ value, onChange, preview, showPreview = true, onBusyChange, className = "" }: Props) {
  const v = normalizeCardStyle(value);
  const set = (patch: Partial<CardStyle>) => onChange({ ...v, ...patch });
  const fileRef = useRef<HTMLInputElement>(null);
  const [localSrc, setLocalSrc] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (localSrc) URL.revokeObjectURL(localSrc);
  }, [localSrc]);

  useEffect(() => onBusyChange?.(uploading), [uploading, onBusyChange]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    const url = URL.createObjectURL(file);
    setLocalSrc(url);
    setUploading(true);
    try {
      const id = await uploadImage(file, "card");
      onChange({ ...v, imageId: id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la imagen.");
      setLocalSrc(null);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const imgSrc = localSrc ?? (v.imageId ? imageUrl(v.imageId) : null);
  const hasImage = !!imgSrc;

  return (
    <div className={className}>
      {showPreview ? (
        <div className="sticky top-2 z-10 mb-6 pt-1">
          <div className="relative">
            <EventCard event={{ ...preview, cardStyle: v }} imageSrc={localSrc} morph={false} />
            {uploading ? (
              <div className="absolute inset-x-0 bottom-3 flex justify-center">
                <span className="rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">Subiendo imagen…</span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="divide-y divide-line">
        <Section title="Color">
          <Swatches label="Color de la tarjeta" value={v.color} onChange={(hex) => set({ color: hex })} />
          <div className="mt-4">
            <Switch
              label="Degradado"
              checked={!!v.color2}
              onChange={(on) => set({ color2: on ? pickSecond(v.color) : null })}
            />
          </div>
          {v.color2 ? (
            <div className="mt-3 rise">
              <p className="mb-2 text-[12px] font-medium text-muted">Se funde hacia…</p>
              <Swatches label="Segundo color" value={v.color2} onChange={(hex) => set({ color2: hex })} />
            </div>
          ) : null}
        </Section>

        <Section title="Textura">
          <Segmented
            label="Textura"
            className="w-full"
            value={v.texture}
            onChange={(t) => set({ texture: t })}
            options={TEXTURES.map((t) => ({ value: t.value, label: t.label }))}
          />
          <Slider
            className="mt-4"
            label="Intensidad"
            value={v.textureIntensity}
            disabled={v.texture === "none"}
            onChange={(n) => set({ textureIntensity: n })}
          />
        </Section>

        <Section
          title="Imagen"
          aside={
            hasImage ? (
              <button
                type="button"
                onClick={() => {
                  setLocalSrc(null);
                  set({ imageId: null });
                }}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-contra"
                disabled={uploading}
              >
                <IconTrash className="size-4" /> Quitar
              </button>
            ) : null
          }
        >
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => onFile(e.target.files?.[0])} />
          {hasImage ? (
            <>
              <BlendPicker value={v.imageBlend} onChange={(b) => set({ imageBlend: b })} color={v.color} src={imgSrc!} />
              <Slider className="mt-4" label="Opacidad" value={v.imageOpacity} onChange={(n) => set({ imageOpacity: n })} />
              <Button variant="secondary" size="sm" className="mt-4" icon={<IconUpload />} onClick={() => fileRef.current?.click()} loading={uploading}>
                Cambiar foto
              </Button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex w-full items-center gap-4 rounded-[18px] border-[1.5px] border-dashed border-line-strong bg-surface/60 px-4 py-4 text-left transition-colors duration-300 hover:bg-surface"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-paper-sunk text-ink-2 shadow-[inset_0_1px_2px_rgb(40_30_15/0.12)]">
                <IconImage className="size-5" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold text-ink">{uploading ? "Subiendo…" : "Agrega una foto"}</span>
                <span className="block text-[13px] text-muted">Se funde con el color de la tarjeta. JPG, PNG o WebP.</span>
              </span>
            </button>
          )}
          {error ? <p className="field-error">{error}</p> : null}
        </Section>
      </div>
    </div>
  );
}

/** Segundo color sugerido para el degradado: un vecino de la paleta. */
function pickSecond(c: string) {
  const i = CARD_PALETTE.findIndex((p) => p.hex === normalizeHex(c));
  if (i < 0) return CARD_PALETTE[2].hex;
  return CARD_PALETTE[(i + 2) % CARD_PALETTE.length].hex;
}
