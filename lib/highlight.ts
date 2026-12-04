import type { Card } from "@/lib/db";
import { PHOTO_PROMPTS, PROMPTS } from "@/lib/prompts";

export type GroupHighlight = {
  givenName: string;
  name: string;
  mood: string;
  note: string;
  words: string[];
  collageLine: string;
  photoIndexes: number[];
};

export type HighlightResult =
  | { ok: true; highlight: GroupHighlight }
  | { ok: false; reason: "missing" | "failed" };

type PhotoNote = { index: number; name: string; caption: string };

export function parseHighlight(value: unknown): GroupHighlight | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Partial<GroupHighlight>;
  if (typeof row.name !== "string" || typeof row.mood !== "string" || typeof row.note !== "string") {
    return null;
  }
  const words = Array.isArray(row.words) ? row.words.filter((word) => typeof word === "string") : [];
  const photoIndexes = Array.isArray(row.photoIndexes)
    ? row.photoIndexes.filter((index) => Number.isInteger(index))
    : [];
  return {
    givenName: typeof row.givenName === "string" ? row.givenName : row.name,
    name: row.name,
    mood: row.mood,
    note: row.note,
    words,
    collageLine: typeof row.collageLine === "string" ? row.collageLine : "",
    photoIndexes,
  };
}

export async function writeHighlight(givenName: string, cards: Card[]): Promise<HighlightResult> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return { ok: false, reason: "missing" };

  const photos = photoNotes(cards);
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You title a private friend group's year from what they actually wrote. Use their words, names, places, and meals. Do not invent events. Return JSON with name, mood, note, words, collageLine, and photoIndexes.",
          },
          {
            role: "user",
            content: JSON.stringify({
              currentName: givenName,
              reflections: cards.map((card) => ({
                name: card.displayName,
                answers: labeled(card.answers),
                captions: labeled(card.captions),
              })),
              photos,
              rules: {
                name: "At most 40 characters. A name for this circle, not a sentence.",
                mood: "A warm phrase of at most 12 words.",
                note: "One sentence about the mood.",
                words: "Five to eight short words that really appear in the writing, lowercase.",
                collageLine: "One line about the pictures, using the captions.",
                photoIndexes: "The photo numbers in the order they should appear. Include each number once.",
              },
            }),
          },
        ],
      }),
    });
    if (!response.ok) {
      console.error("Highlight request failed", response.status);
      return { ok: false, reason: "failed" };
    }
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return { ok: false, reason: "failed" };
    const highlight = normalizeHighlight(givenName, JSON.parse(content) as unknown, photos.length);
    if (!highlight) return { ok: false, reason: "failed" };
    return { ok: true, highlight };
  } catch (error) {
    console.error(error);
    return { ok: false, reason: "failed" };
  }
}

function labeled(record: Record<string, string>) {
  const labeledRecord: Record<string, string> = {};
  for (const prompt of PROMPTS) {
    const value = record[prompt.id]?.trim();
    if (value) labeledRecord[prompt.label] = value;
  }
  return labeledRecord;
}

function photoNotes(cards: Card[]): PhotoNote[] {
  const notes: PhotoNote[] = [];
  for (const card of cards) {
    for (const prompt of PHOTO_PROMPTS) {
      if (!card.photoPaths[prompt.id]) continue;
      notes.push({
        index: notes.length + 1,
        name: card.displayName,
        caption: card.captions[prompt.id]?.trim() || prompt.label,
      });
    }
  }
  return notes;
}

function normalizeHighlight(givenName: string, value: unknown, photoCount: number): GroupHighlight | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const name = cleanLine(row.name, 40);
  const mood = cleanLine(row.mood, 80);
  const note = cleanLine(row.note, 180);
  const collageLine = cleanLine(row.collageLine, 140);
  if (!name || !mood || !note) return null;
  const words = uniqueWords(row.words);
  const photoIndexes = photoOrder(row.photoIndexes, photoCount);
  return {
    givenName: cleanLine(givenName, 40) || givenName,
    name,
    mood,
    note,
    words,
    collageLine,
    photoIndexes,
  };
}

function cleanLine(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function uniqueWords(value: unknown) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const words: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const word = entry.toLowerCase().replace(/[^a-z0-9'-]/g, "").slice(0, 24);
    if (word.length < 3 || seen.has(word)) continue;
    seen.add(word);
    words.push(word);
    if (words.length >= 8) break;
  }
  return words;
}

function photoOrder(value: unknown, photoCount: number) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const indexes: number[] = [];
  for (const entry of value) {
    const number = typeof entry === "number" ? entry : Number.NaN;
    const index = number - 1;
    if (!Number.isInteger(index) || index < 0 || index >= photoCount || seen.has(index)) continue;
    seen.add(index);
    indexes.push(index);
  }
  return indexes;
}
