import type { Card } from "@/lib/db";
import { PHOTO_PROMPTS } from "@/lib/prompts";
import { signedPhotoUrl } from "@/lib/photos";

export type DashboardWord = {
  text: string;
  count: number;
};

export type DashboardPhoto = {
  url: string;
  caption: string;
  name: string;
};

export type Dashboard = {
  mood: string;
  note: string;
  words: DashboardWord[];
  photos: DashboardPhoto[];
  collageLine?: string;
};

const STOP = new Set([
  "a", "an", "the", "and", "or", "but", "if", "in", "on", "at", "to", "for", "of", "with", "from",
  "by", "as", "is", "was", "were", "are", "be", "been", "being", "it", "its", "this", "that",
  "these", "those", "i", "im", "ive", "id", "me", "my", "mine", "we", "our", "ours", "you", "your",
  "yours", "they", "them", "their", "he", "she", "his", "her", "hers", "what", "when", "who", "how",
  "about", "into", "over", "after", "before", "just", "really", "very", "so", "too", "than", "then",
  "there", "here", "have", "has", "had", "did", "do", "done", "not", "no", "yes", "some", "any",
  "all", "more", "most", "much", "many", "few", "one", "two", "year", "years", "something",
  "someone", "somewhere", "tried", "try", "trying", "want", "wanted", "wanting", "also", "still",
  "again", "back", "out", "got", "get", "getting", "going", "went", "come", "came", "because",
  "while", "where", "which", "would", "could", "should", "really", "like", "liked", "just",
  "moment", "person", "place", "shaped", "favorite", "favourite", "food", "restaurant", "song",
  "show", "book", "coming", "proud", "next", "taking", "sentences", "picture", "line", "this",
]);

const MOODS: { id: string; label: string; title: string; words: string[] }[] = [
  {
    id: "hopeful",
    label: "hopeful",
    title: "Looking toward what's next",
    words: ["hope", "hoping", "hoped", "forward", "begin", "beginning", "grow", "growing", "ahead", "future", "start", "starting"],
  },
  {
    id: "proud",
    label: "proud",
    title: "Proud of what you kept",
    words: ["proud", "promise", "promised", "finished", "finish", "built", "build", "learned", "learning", "brave", "courage"],
  },
  {
    id: "grateful",
    label: "grateful",
    title: "Grateful, and close to your people",
    words: ["thank", "thanks", "grateful", "gratitude", "glad", "love", "loved", "loving", "family", "friend", "friends"],
  },
  {
    id: "calm",
    label: "calm",
    title: "Quieter than it used to be",
    words: ["quiet", "quieter", "slow", "slower", "rest", "rested", "soft", "calm", "peace", "peaceful", "gentle"],
  },
  {
    id: "tender",
    label: "tender",
    title: "Tender about what changed",
    words: ["miss", "missed", "missing", "hard", "goodbye", "grief", "lost", "leave", "left", "letting"],
  },
  {
    id: "playful",
    label: "playful",
    title: "Still making room for fun",
    words: ["fun", "funny", "laugh", "laughed", "laughing", "dance", "danced", "trip", "travel", "traveled", "party"],
  },
];

function cardText(card: Card) {
  return [...Object.values(card.answers), ...Object.values(card.captions)].join(" ");
}

function normalize(text: string) {
  return text.toLowerCase().replace(/['’]/g, "");
}

function hasWord(text: string, word: string) {
  return new RegExp(`(?:^|[^a-z])${word}(?:[^a-z]|$)`).test(text);
}

function wordsIn(text: string) {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !STOP.has(word));
}

function highlightedWords(cards: Card[]): DashboardWord[] {
  const people = new Map<string, number>();
  const times = new Map<string, number>();
  for (const card of cards) {
    const tokens = wordsIn(cardText(card));
    const seen = new Set(tokens);
    for (const word of tokens) times.set(word, (times.get(word) ?? 0) + 1);
    for (const word of seen) people.set(word, (people.get(word) ?? 0) + 1);
  }

  const shared = [...people.entries()]
    .filter(([, count]) => cards.length > 1 && count >= 2)
    .map(([text, count]) => ({ text, count }));

  const repeated = [...times.entries()]
    .filter(([, count]) => count >= 2)
    .map(([text, count]) => ({ text, count }));

  const chosen = new Map<string, number>();
  for (const word of shared) chosen.set(word.text, word.count);
  for (const word of repeated) {
    if (!chosen.has(word.text)) chosen.set(word.text, word.count);
  }
  if (chosen.size < 5) {
    for (const [text, count] of [...people.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)) {
      if (chosen.size >= 8) break;
      if (!chosen.has(text)) chosen.set(text, Math.max(count, times.get(text) ?? 1));
    }
  }

  return [...chosen.entries()]
    .map(([text, count]) => ({ text, count }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, 10);
}

function moodOf(cards: Card[]) {
  const texts = cards.map((card) => normalize(cardText(card)));
  const scored = MOODS.map((mood) => {
    const hits = texts.filter((text) => mood.words.some((word) => hasWord(text, word))).length;
    return { ...mood, hits };
  })
    .filter((mood) => mood.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.label.localeCompare(b.label));

  if (scored.length === 0) {
    return {
      mood: "A year you wanted each other to see",
      note: "The pictures hold what the sentences leave out.",
    };
  }

  const top = scored[0];
  const second = scored[1];
  const note =
    cards.length === 1
      ? "It shows up in the way this year was written."
      : top.hits === cards.length
        ? "It shows up in every reflection."
        : `It shows up in ${top.hits} of ${cards.length} reflections.`;

  if (second && second.hits === top.hits) {
    return {
      mood: `${top.label[0].toUpperCase()}${top.label.slice(1)} and ${second.label}`,
      note,
    };
  }

  return { mood: top.title, note };
}

export async function buildDashboard(cards: Card[]): Promise<Dashboard> {
  const photos: DashboardPhoto[] = [];
  for (const card of cards) {
    for (const prompt of PHOTO_PROMPTS) {
      const path = card.photoPaths[prompt.id];
      if (!path) continue;
      photos.push({
        url: await signedPhotoUrl(path),
        caption: card.captions[prompt.id] ?? "",
        name: card.displayName,
      });
    }
  }
  const tone = moodOf(cards);
  return {
    mood: tone.mood,
    note: tone.note,
    words: highlightedWords(cards),
    photos,
  };
}
