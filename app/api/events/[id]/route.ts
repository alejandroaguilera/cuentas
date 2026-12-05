import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiUser, detailResponse, handler, loadOwnedEvent, readJson } from "@/lib/api";
import { toCardStyle } from "@/lib/data";
import { assertCardImage, checkDates } from "@/lib/events";
import { eventPatchSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req, { params }: Ctx) => {
  const user = await apiUser();
  const { id } = await params;
  const res = await detailResponse(id, user.id);
  res.headers.set("Cache-Control", "no-store");
  return res;
});

export const PATCH = handler(async (req, { params }: Ctx) => {
  const user = await apiUser();
  const { id } = await params;
  await loadOwnedEvent(id, user.id);
  const input = await readJson(req, eventPatchSchema);
  const current = await prisma.event.findUniqueOrThrow({
    where: { id },
    select: { startsAt: true, endsAt: true, cardStyle: true },
  });

  const data: Prisma.EventUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.kind !== undefined) data.kind = input.kind;
  if (input.description !== undefined) data.description = input.description;
  if (input.startsAt !== undefined) data.startsAt = input.startsAt;
  if (input.endsAt !== undefined) data.endsAt = input.endsAt;
  if (input.budgetCents !== undefined) data.budgetCents = input.budgetCents;
  if (input.placeName !== undefined) data.placeName = input.placeName;
  if (input.address !== undefined) data.address = input.address;
  if (input.status !== undefined) data.status = input.status;
  checkDates(
    input.startsAt !== undefined ? input.startsAt : current.startsAt,
    input.endsAt !== undefined ? input.endsAt : current.endsAt,
  );
  if (input.cardStyle) {
    const prev = toCardStyle(current.cardStyle);
    const next = toCardStyle({ ...prev, ...input.cardStyle });
    if (next.imageId && next.imageId !== prev.imageId) await assertCardImage(next.imageId, user.id);
    data.cardStyle = next;
  }

  await prisma.event.update({ where: { id }, data });
  return detailResponse(id, user.id);
});

export const DELETE = handler(async (_req, { params }: Ctx) => {
  const user = await apiUser();
  const { id } = await params;
  await loadOwnedEvent(id, user.id);
  // Gastos, partes, tickets y personas se borran en cascada.
  await prisma.$transaction([
    prisma.expenseShare.deleteMany({ where: { expense: { eventId: id } } }),
    prisma.expense.deleteMany({ where: { eventId: id } }),
    prisma.event.delete({ where: { id } }),
  ]);
  return Response.json({ ok: true });
});
