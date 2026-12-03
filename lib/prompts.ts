export const YEAR = 2026;
export const MAX_CARDS = 30;
export const NAME_MAX = 40;

export type Prompt = {
  id: string;
  label: string;
  kind: "text" | "photo";
  max: number;
  hint: string;
};

export const PROMPTS: Prompt[] = [
  {
    id: "year",
    label: "The year in a few sentences",
    kind: "text",
    max: 500,
    hint: "A few sentences is enough.",
  },
  {
    id: "moment",
    label: "A moment I want to keep",
    kind: "photo",
    max: 80,
    hint: "A line about this picture.",
  },
  {
    id: "place",
    label: "A person or place that shaped the year",
    kind: "photo",
    max: 80,
    hint: "Who or where this is.",
  },
  {
    id: "food",
    label: "Favorite food",
    kind: "text",
    max: 200,
    hint: "The meal you wanted again.",
  },
  {
    id: "restaurant",
    label: "A restaurant I tried",
    kind: "text",
    max: 200,
    hint: "The name, and the city if you want.",
  },
  {
    id: "song",
    label: "A song, show, or book I kept coming back to",
    kind: "text",
    max: 200,
    hint: "A title is enough.",
  },
  {
    id: "tried",
    label: "Something I tried",
    kind: "photo",
    max: 80,
    hint: "What this picture is.",
  },
  {
    id: "proud",
    label: "What I'm proud of",
    kind: "text",
    max: 200,
    hint: "One thing you did.",
  },
  {
    id: "letgo",
    label: "Something I let go of",
    kind: "text",
    max: 200,
    hint: "A habit, a worry, a plan.",
  },
  {
    id: "next",
    label: "What I am taking into next year",
    kind: "photo",
    max: 80,
    hint: "A line about what comes with you.",
  },
];

export const PHOTO_PROMPTS = PROMPTS.filter((prompt) => prompt.kind === "photo");
export const COVER_PROMPT_ID = PHOTO_PROMPTS[0].id;

export function promptById(id: string) {
  return PROMPTS.find((prompt) => prompt.id === id);
}
