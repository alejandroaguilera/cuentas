import { prisma } from "./db";
import { ApiError } from "./api";

/** La imagen de fondo de la tarjeta debe ser una imagen `card` subida por el mismo usuario. */
export async function assertCardImage(imageId: string, userId: string) {
  const img = await prisma.image.findUnique({ where: { id: imageId }, select: { ownerId: true, kind: true } });
  if (!img || img.ownerId !== userId || img.kind !== "card") throw new ApiError(400, "La imagen de la tarjeta no es válida.");
}

export function checkDates(startsAt: Date | null, endsAt: Date | null) {
  if (startsAt && endsAt && endsAt < startsAt) throw new ApiError(400, "La fecha de fin no puede ser antes del inicio.");
}
