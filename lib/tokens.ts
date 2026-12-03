import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

export function randomSlug() {
  return randomBytes(12).toString("base64url");
}

export function randomToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function tokensMatch(token: string | null, hash: string) {
  if (!token) return false;
  const actual = Buffer.from(hashToken(token));
  const expected = Buffer.from(hash);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

let secretPromise: Promise<string> | null = null;

export function signingSecret() {
  if (process.env.TOKEN_SECRET) return Promise.resolve(process.env.TOKEN_SECRET);
  if (!secretPromise) {
    secretPromise = readOrCreateSecret();
  }
  return secretPromise;
}

async function readOrCreateSecret() {
  const dir = path.join(process.cwd(), "data");
  const file = path.join(dir, "secret");
  try {
    const existing = await readFile(file, "utf8");
    if (existing.trim()) return existing.trim();
  } catch {
    // Create one for this machine.
  }
  await mkdir(dir, { recursive: true });
  const created = randomBytes(32).toString("base64url");
  await writeFile(file, created, { flag: "wx" }).catch(async () => {
    const existing = await readFile(file, "utf8");
    if (existing.trim()) return;
    throw new Error("Could not store the local signing secret.");
  });
  const stored = await readFile(file, "utf8");
  return stored.trim();
}

export async function signPayload(payload: string, ttlMs = 60 * 60 * 1000) {
  const exp = String(Date.now() + ttlMs);
  const sig = createHmac("sha256", await signingSecret())
    .update(`${payload}.${exp}`)
    .digest("base64url");
  return { exp, sig };
}

export async function verifyPayload(payload: string, exp: string, sig: string) {
  if (!/^\d+$/.test(exp) || !sig) return false;
  if (Number(exp) < Date.now()) return false;
  const expected = createHmac("sha256", await signingSecret())
    .update(`${payload}.${exp}`)
    .digest("base64url");
  const actual = Buffer.from(sig);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length) return false;
  return timingSafeEqual(actual, wanted);
}
