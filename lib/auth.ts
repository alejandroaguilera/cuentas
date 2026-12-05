import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import type { SessionUser } from "./types";

export const SESSION_COOKIE = "cuentas_session";
const SESSION_DAYS = 30;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 8;

/** Correos siempre en minúsculas y sin espacios. */
export function normalizeEmail(email: string) {
  return email.replace(/\s+/g, "").toLowerCase();
}

let secretKey: Uint8Array | null = null;
function getSecret() {
  if (secretKey) return secretKey;
  const raw = process.env.AUTH_SECRET;
  if (!raw || raw.length < 16) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET no está configurado (mínimo 16 caracteres).");
    console.warn("[auth] AUTH_SECRET falta o es muy corto; usando un secreto de desarrollo.");
  }
  secretKey = new TextEncoder().encode(raw && raw.length >= 16 ? raw : "cuentas-dev-secret-no-usar-en-produccion");
  return secretKey;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

// Hash de relleno para que un correo inexistente tarde lo mismo que una contraseña incorrecta.
const DUMMY_HASH = "$2b$12$ZPaCqqWy21XizpAq2ebzKubrfWFiWakXvELIiu2y388IFsht3aZ1G";

export async function verifyPassword(password: string, hash: string | null | undefined) {
  if (!hash) {
    await bcrypt.compare(password, DUMMY_HASH).catch(() => false);
    return false;
  }
  return bcrypt.compare(password, hash);
}

export function toSessionUser(u: { id: string; name: string; email: string }): SessionUser {
  return { id: u.id, name: u.name, email: u.email };
}

/** Crea el JWT y lo deja en la cookie. Solo en route handlers / server actions. */
export async function createSession(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

async function readSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Usuario de la sesión actual (o null). Se consulta la base para tener nombre/correo al día. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const id = await readSessionUserId();
  if (!id) return null;
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true } });
  return user ? toSessionUser(user) : null;
});

/**
 * Para páginas: si no hay sesión redirige a /entrar.
 * `next` (opcional) es la ruta a la que volver después de entrar, p. ej. `/e/${id}`.
 */
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    redirect(safeNext ? `/entrar?next=${encodeURIComponent(safeNext)}` : "/entrar");
  }
  return user;
}
