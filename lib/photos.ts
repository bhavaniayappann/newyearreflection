import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { ApiError } from "@/lib/errors";
import { backend } from "@/lib/backend";
import { signPayload } from "@/lib/tokens";

const BUCKET = "card-photos";

export function sniffImage(bytes: Buffer): "jpg" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export function isSafePhotoName(value: string) {
  return /^[0-9a-f-]{36}\.(jpg|webp)$/i.test(value);
}

function contentType(name: string) {
  return name.endsWith(".webp") ? "image/webp" : "image/jpeg";
}

function photosDir() {
  return path.join(process.cwd(), "data", "photos");
}

export async function savePhoto(bytes: Buffer, ext: "jpg" | "webp") {
  const name = `${randomUUID()}.${ext}`;
  const store = backend();
  if (store.kind === "local") {
    const dir = photosDir();
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), bytes);
    return name;
  }
  const { error } = await store.client.storage.from(BUCKET).upload(name, bytes, {
    contentType: contentType(name),
    upsert: false,
  });
  if (error) {
    console.error(error);
    throw new ApiError(500, "A photo could not be saved.");
  }
  return name;
}

export async function deletePhoto(name: string) {
  if (!isSafePhotoName(name)) return;
  const store = backend();
  if (store.kind === "local") {
    await rm(path.join(photosDir(), name), { force: true });
    return;
  }
  const { error } = await store.client.storage.from(BUCKET).remove([name]);
  if (error) console.error(error);
}

export async function signedPhotoUrl(name: string) {
  if (!isSafePhotoName(name)) throw new ApiError(500, "A photo path was not valid.");
  const store = backend();
  if (store.kind === "local") {
    const { exp, sig } = await signPayload(name);
    return `/api/media?path=${encodeURIComponent(name)}&exp=${encodeURIComponent(exp)}&sig=${encodeURIComponent(sig)}`;
  }
  const { data, error } = await store.client.storage.from(BUCKET).createSignedUrl(name, 60 * 60);
  if (error || !data?.signedUrl) {
    console.error(error);
    throw new ApiError(500, "A photo could not be opened.");
  }
  return data.signedUrl;
}

export async function readLocalPhoto(name: string) {
  if (!isSafePhotoName(name)) return null;
  try {
    return await readFile(path.join(photosDir(), name));
  } catch {
    return null;
  }
}

export function photoContentType(name: string) {
  return contentType(name);
}
