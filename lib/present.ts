import type { Card, Group } from "@/lib/db";
import { buildDashboard, type Dashboard } from "@/lib/dashboard";
import { COVER_PROMPT_ID, MAX_CARDS, PROMPTS } from "@/lib/prompts";
import { signedPhotoUrl } from "@/lib/photos";

export type GroupCardSummary = {
  id: string;
  displayName: string;
  coverUrl: string;
  createdAt: string;
};

export type GroupSummary = {
  slug: string;
  name: string;
  count: number;
  full: boolean;
  closed: boolean;
  dashboard: Dashboard | null;
  cards: GroupCardSummary[];
};

export type CardPromptView = {
  id: string;
  label: string;
  kind: "text" | "photo";
  text: string;
  photoUrl?: string;
};

export type CardDetail = {
  id: string;
  displayName: string;
  createdAt: string;
  groupName: string;
  groupSlug: string;
  closed: boolean;
  prompts: CardPromptView[];
};

export async function presentGroup(group: Group, cards: Card[]): Promise<GroupSummary> {
  const summaries = await Promise.all(
    cards.map(async (card) => {
      const cover = card.photoPaths[COVER_PROMPT_ID];
      return {
        id: card.id,
        displayName: card.displayName,
        coverUrl: cover ? await signedPhotoUrl(cover) : "",
        createdAt: card.createdAt,
      };
    }),
  );
  const closed = Boolean(group.closedAt);
  return {
    slug: group.slug,
    name: group.name,
    count: cards.length,
    full: cards.length >= MAX_CARDS,
    closed,
    dashboard: cards.length > 0 ? await buildDashboard(cards) : null,
    cards: summaries,
  };
}

export async function presentCard(group: Group, card: Card): Promise<CardDetail> {
  const prompts = await Promise.all(
    PROMPTS.map(async (prompt) => {
      if (prompt.kind === "text") {
        return {
          id: prompt.id,
          label: prompt.label,
          kind: prompt.kind,
          text: card.answers[prompt.id] ?? "",
        };
      }
      const path = card.photoPaths[prompt.id];
      return {
        id: prompt.id,
        label: prompt.label,
        kind: prompt.kind,
        text: card.captions[prompt.id] ?? "",
        photoUrl: path ? await signedPhotoUrl(path) : "",
      };
    }),
  );
  return {
    id: card.id,
    displayName: card.displayName,
    createdAt: card.createdAt,
    groupName: group.name,
    groupSlug: group.slug,
    closed: Boolean(group.closedAt),
    prompts,
  };
}
