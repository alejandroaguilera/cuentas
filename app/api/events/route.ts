import { prisma } from "@/lib/db";
import { ApiError, apiUser, detailResponse, handler, newInviteToken, readJson } from "@/lib/api";
import { listEvents, toCardStyle } from "@/lib/data";
import { sendInvites } from "@/lib/invites";
import { assertCardImage, checkDates } from "@/lib/events";
import { eventCreateSchema } from "@/lib/schemas";

export const GET = handler(async () => {
  const user = await apiUser();
  return Response.json(await listEvents(user.id), { headers: { "Cache-Control": "no-store" } });
});

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await readJson(req, eventCreateSchema);
  checkDates(input.startsAt ?? null, input.endsAt ?? null);
  if (input.cardStyle?.imageId) await assertCardImage(input.cardStyle.imageId, user.id);

  // Personas iniciales: sin repetidos y sin el propio creador.
  const seen = new Set<string>([user.email]);
  const people: { name: string; email: string }[] = [];
  for (const p of input.members ?? []) {
    if (p.email === user.email) throw new ApiError(400, "No necesitas agregarte: ya estás en el evento como creador.");
    if (seen.has(p.email)) throw new ApiError(400, `El correo ${p.email} está repetido.`);
    seen.add(p.email);
    people.push(p);
  }
  // Si alguien ya tiene cuenta, el Member nace ligado.
  const users = people.length
    ? await prisma.user.findMany({ where: { email: { in: people.map((p) => p.email) } }, select: { id: true, email: true } })
    : [];
  const userByEmail = new Map(users.map((u) => [u.email, u.id]));

  const event = await prisma.event.create({
    data: {
      ownerId: user.id,
      name: input.name,
      kind: input.kind ?? "viaje",
      description: input.description,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      budgetCents: input.budgetCents ?? null,
      placeName: input.placeName,
      address: input.address,
      status: input.status ?? "open",
      cardStyle: toCardStyle(input.cardStyle ?? {}),
      members: {
        create: [
          {
            userId: user.id,
            name: user.name,
            email: user.email,
            isOwner: true,
            inviteToken: newInviteToken(),
            joinedAt: new Date(),
          },
          ...people.map((p) => ({
            userId: userByEmail.get(p.email) ?? null,
            name: p.name,
            email: p.email,
            inviteToken: newInviteToken(),
          })),
        ],
      },
    },
    select: { id: true, members: { where: { isOwner: false }, select: { id: true } } },
  });

  await sendInvites(event.members.map((m) => m.id));
  return detailResponse(event.id, user.id, 201);
});
