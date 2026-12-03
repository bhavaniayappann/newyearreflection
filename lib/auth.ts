import { createHmac, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { promisify } from "util";
import { getAccountById, type Group } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { signingSecret } from "@/lib/tokens";

const scryptAsync = promisify(scrypt);
const SESSION_COOKIE = "nyr_session";
const SESSION_MS = 1000 * 60 * 60 * 24 * 30;

export type SessionAccount = { id: string; email: string };

export function normalizeEmail(value: unknown) {
  if (typeof value !== "string") throw new ApiError(400, "Enter a valid email.");
  const email = value.trim().toLowerCase();
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "Enter a valid email.");
  }
  return email;
}

export function normalizePassword(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 72) {
    throw new ApiError(400, "Use a password between 8 and 72 characters.");
  }
  return value;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  const key = (await scryptAsync(password, salt, 32)) as Buffer;
  return `scrypt$${salt}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !key) return false;
  const actual = (await scryptAsync(password, salt, 32)) as Buffer;
  const expected = Buffer.from(key, "base64url");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export async function setSession(accountId: string) {
  const exp = Date.now() + SESSION_MS;
  const payload = Buffer.from(JSON.stringify({ sub: accountId, exp })).toString("base64url");
  const sig = createHmac("sha256", await signingSecret()).update(payload).digest("base64url");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function currentAccount(): Promise<SessionAccount | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = createHmac("sha256", await signingSecret()).update(payload).digest("base64url");
  const actual = Buffer.from(sig);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  let body: { sub?: unknown; exp?: unknown };
  try {
    body = JSON.parse(Buffer.from(payload, "base64url").toString()) as { sub?: unknown; exp?: unknown };
  } catch {
    return null;
  }
  if (typeof body.sub !== "string" || typeof body.exp !== "number" || body.exp < Date.now()) return null;
  const account = await getAccountById(body.sub);
  if (!account) return null;
  return { id: account.id, email: account.email };
}

export async function requireAccount() {
  const account = await currentAccount();
  if (!account) throw new ApiError(401, "Log in to start a group.");
  return account;
}

export async function requireGroupOwner(group: Group) {
  const account = await requireAccount();
  if (!group.ownerId || group.ownerId !== account.id) {
    throw new ApiError(403, "Only the person who started this group can change it.");
  }
  return account;
}
