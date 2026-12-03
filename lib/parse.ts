import { ApiError } from "@/lib/errors";
import { NAME_MAX, PROMPTS } from "@/lib/prompts";
import { sniffImage } from "@/lib/photos";

export type ParsedPhoto = { bytes: Buffer; ext: "jpg" | "webp" };

export type ParsedReflection = {
  displayName: string;
  answers: Record<string, string>;
  captions: Record<string, string>;
  photos: Record<string, ParsedPhoto>;
};

function field(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function limited(value: unknown, max: number, emptyMessage: string, longMessage: string) {
  if (typeof value !== "string") throw new ApiError(400, emptyMessage);
  const text = value.replace(/\u0000/g, "").trim();
  if (!text) throw new ApiError(400, emptyMessage);
  if (text.length > max) throw new ApiError(400, longMessage);
  return text;
}

function objectOf(value: string, label: string) {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("bad");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new ApiError(400, `${label} could not be read.`);
  }
}

export function parseGroupName(value: string) {
  return limited(value, NAME_MAX, "Name the group.", "That group name is too long.");
}

export async function parseReflection(
  form: FormData,
  photos: "required" | "optional",
): Promise<ParsedReflection> {
  const displayName = limited(
    field(form, "displayName"),
    NAME_MAX,
    "Add your name.",
    "That name is too long.",
  );
  const answersRaw = objectOf(field(form, "answers") || "{}", "The answers");
  const captionsRaw = objectOf(field(form, "captions") || "{}", "The captions");
  const answers: Record<string, string> = {};
  const captions: Record<string, string> = {};
  const files: Record<string, ParsedPhoto> = {};

  for (const prompt of PROMPTS) {
    if (prompt.kind === "text") {
      answers[prompt.id] = limited(
        answersRaw[prompt.id],
        prompt.max,
        `Add a few words for “${prompt.label}”.`,
        `“${prompt.label}” is too long.`,
      );
      continue;
    }
    captions[prompt.id] = limited(
      captionsRaw[prompt.id],
      prompt.max,
      `Add a caption for “${prompt.label}”.`,
      `The caption for “${prompt.label}” is too long.`,
    );
    const file = form.get(prompt.id);
    if (!(file instanceof File) || file.size === 0) {
      if (photos === "required") {
        throw new ApiError(400, `Add a photo for “${prompt.label}”.`);
      }
      continue;
    }
    if (file.size > 2_000_000) {
      throw new ApiError(400, "Each photo needs to be under 2 MB.");
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const ext = sniffImage(bytes);
    if (!ext) throw new ApiError(400, "Use a JPEG or WebP photo.");
    files[prompt.id] = { bytes, ext };
  }

  return { displayName, answers, captions, photos: files };
}

export function parseGroupNameField(form: FormData) {
  return parseGroupName(field(form, "name"));
}
