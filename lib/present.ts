import type { Card, Group } from "@/lib/db";
import { buildDashboard, type Dashboard, type DashboardPhoto } from "@/lib/dashboard";
import type { GroupHighlight } from "@/lib/highlight";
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
    dashboard: cards.length > 0 ? await presentDashboard(cards, group.highlight) : null,
    cards: summaries,
  };
}

async function presentDashboard(cards: Card[], highlight: GroupHighlight | null): Promise<Dashboard> {
  const dashboard = await buildDashboard(cards);
  if (!highlight) return dashboard;
  return {
    ...dashboard,
    mood: highlight.mood,
    note: highlight.note,
    collageLine: highlight.collageLine,
    words: highlight.words.map((text, index) => ({ text, count: highlight.words.length - index })),
    photos: orderPhotos(dashboard.photos, highlight.photoIndexes),
  };
}

function orderPhotos(photos: DashboardPhoto[], indexes: number[]) {
  const used = new Set<number>();
  const ordered: DashboardPhoto[] = [];
  for (const index of indexes) {
    const photo = photos[index];
    if (!photo || used.has(index)) continue;
    used.add(index);
    ordered.push(photo);
  }
  photos.forEach((photo, index) => {
    if (!used.has(index)) ordered.push(photo);
  });
  return ordered.length > 0 ? ordered : photos;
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
