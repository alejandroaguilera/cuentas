import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import { getSessionUser } from "./auth";
import { getEventDetail } from "./data";
import type { EventDetailDTO, SessionUser } from "./types";

z.config(z.locales.es());

/** Error con status HTTP y mensaje en español que se manda tal cual al cliente. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (msg = "No encontrado.") => new ApiError(404, msg);

export function jsonError(status: number, error: string) {
  return Response.json({ error }, { status });
}

/** Envuelve un route handler: convierte ApiError/ZodError en `{ error }` y nunca filtra detalles internos. */
export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return jsonError(err.status, err.message);
      if (err instanceof z.ZodError) return jsonError(400, zodMessage(err));
      // redirect()/notFound() de Next lanzan errores especiales: hay que dejarlos pasar.
      if (err && typeof err === "object" && "digest" in err) throw err;
      console.error("[api]", req.method, new URL(req.url).pathname, err);
      return jsonError(500, "Ocurrió un error inesperado. Intenta de nuevo.");
    }
  };
}

export function zodMessage(err: z.ZodError) {
  const issue = err.issues[0];
  if (!issue) return "Datos inválidos.";
  return issue.message;
}

export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "El cuerpo de la petición no es JSON válido.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, zodMessage(parsed.error));
  return parsed.data;
}

export async function apiUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Necesitas iniciar sesión.");
  return user;
}

/** El evento si el usuario es creador o miembro ligado; si no, 404 (no se revela que existe). */
export async function loadEventAccess(eventId: string, userId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
    select: { id: true, ownerId: true, name: true },
  });
  if (!event) throw notFound("No encontramos ese evento.");
  return event;
}

/** Igual que loadEventAccess, pero además exige ser el creador (403 si solo es invitado). */
export async function loadOwnedEvent(eventId: string, userId: string) {
  const event = await loadEventAccess(eventId, userId);
  if (event.ownerId !== userId) throw new ApiError(403, "Solo quien creó el evento puede hacer cambios.");
  return event;
}

/**
 * Acceso para gastos: cualquier persona del evento puede registrar; devuelve su Member.
 * `isOwner` distingue al creador, que además puede editar los gastos de todos.
 */
export async function loadEventMember(eventId: string, userId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
    select: { id: true, ownerId: true, status: true, members: { where: { OR: [{ userId }, { isOwner: true }] }, select: { id: true, userId: true, isOwner: true } } },
  });
  if (!event) throw notFound("No encontramos ese evento.");
  const isOwner = event.ownerId === userId;
  const member = (isOwner ? event.members.find((m) => m.isOwner) : undefined) ?? event.members.find((m) => m.userId === userId);
  if (!member) throw notFound("No encontramos ese evento.");
  return { isOwner, memberId: member.id, status: event.status };
}

export async function detailResponse(eventId: string, userId: string, status = 200) {
  const detail: EventDetailDTO | null = await getEventDetail(eventId, userId);
  if (!detail) throw notFound("No encontramos ese evento.");
  return Response.json(detail, { status });
}

/** Token de invitación: 32 bytes aleatorios en base64url. */
export const newInviteToken = () => randomBytes(32).toString("base64url");
/** Id de imagen: 32 caracteres hex aleatorios. */
export const newImageId = () => randomBytes(16).toString("hex");
