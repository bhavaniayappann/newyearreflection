import { deletePhoto, savePhoto } from "@/lib/photos";
import type { ParsedPhoto } from "@/lib/parse";

export async function uploadPhotos(photos: Record<string, ParsedPhoto>) {
  const paths: Record<string, string> = {};
  const saved: string[] = [];
  try {
    for (const [id, photo] of Object.entries(photos)) {
      const name = await savePhoto(photo.bytes, photo.ext);
      paths[id] = name;
      saved.push(name);
    }
    return paths;
  } catch (error) {
    await Promise.all(saved.map((name) => deletePhoto(name)));
    throw error;
  }
}

export async function discardPhotos(paths: Record<string, string>) {
  await Promise.all(Object.values(paths).map((name) => deletePhoto(name)));
}
