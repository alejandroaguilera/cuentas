import { prisma } from "@/lib/db";
import { ApiError, apiUser, handler, newImageId } from "@/lib/api";

const MAX_BYTES = 6 * 1024 * 1024;
// Imágenes de ticket sin gasto que un usuario puede tener pendientes (evita llenar la base).
const MAX_ORPHANS = 40;

/** Tipo real por "magic bytes"; no se confía en el mime declarado. */
function sniff(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP"
  )
    return "image/webp";
  return null;
}

export const POST = handler(async (req) => {
  const user = await apiUser();
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BYTES + 64 * 1024) throw new ApiError(413, "La imagen pesa más de 6 MB.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "Manda la imagen como multipart/form-data en el campo `file`.");
  }
  const kind = form.get("kind");
  if (kind !== "card" && kind !== "receipt") throw new ApiError(400, "El tipo de imagen debe ser `card` o `receipt`.");
  const file = form.get("file");
  if (!(file instanceof Blob)) throw new ApiError(400, "Falta la imagen.");
  if (file.size === 0) throw new ApiError(400, "La imagen está vacía.");
  if (file.size > MAX_BYTES) throw new ApiError(413, "La imagen pesa más de 6 MB.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) throw new ApiError(415, "Solo se aceptan imágenes JPG, PNG o WebP.");

  if (kind === "receipt") {
    const orphans = await prisma.image.count({ where: { ownerId: user.id, kind: "receipt", expenseId: null } });
    if (orphans >= MAX_ORPHANS) {
      // Limpia los tickets huérfanos más viejos de un día antes de rechazar.
      await prisma.image.deleteMany({
        where: { ownerId: user.id, kind: "receipt", expenseId: null, createdAt: { lt: new Date(Date.now() - 86_400_000) } },
      });
      const left = await prisma.image.count({ where: { ownerId: user.id, kind: "receipt", expenseId: null } });
      if (left >= MAX_ORPHANS) throw new ApiError(429, "Tienes demasiadas fotos sin guardar. Guarda o descarta algún gasto primero.");
    }
  }

  const id = newImageId();
  await prisma.image.create({ data: { id, ownerId: user.id, kind, mime, data: Buffer.from(bytes) } });
  return Response.json({ id }, { status: 201 });
});
