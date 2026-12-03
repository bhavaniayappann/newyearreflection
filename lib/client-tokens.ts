export type CardToken = { token: string; displayName: string };

export type GroupBag = {
  groupToken?: string;
  cards: Record<string, CardToken>;
};

const KEY = "nyr.tokens.v1";

function emptyBag(): GroupBag {
  return { cards: {} };
}

function readAll(): Record<string, GroupBag> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const all: Record<string, GroupBag> = {};
    for (const [slug, value] of Object.entries(parsed)) {
      all[slug] = normalize(value);
    }
    return all;
  } catch {
    return {};
  }
}

function normalize(value: unknown): GroupBag {
  if (!value || typeof value !== "object") return emptyBag();
  const record = value as { groupToken?: unknown; cards?: unknown };
  const cards: GroupBag["cards"] = {};
  if (record.cards && typeof record.cards === "object" && !Array.isArray(record.cards)) {
    for (const [id, entry] of Object.entries(record.cards)) {
      if (!entry || typeof entry !== "object") continue;
      const token = (entry as { token?: unknown }).token;
      const displayName = (entry as { displayName?: unknown }).displayName;
      if (typeof token === "string" && token) {
        cards[id] = {
          token,
          displayName: typeof displayName === "string" && displayName ? displayName : "You",
        };
      }
    }
  }
  return {
    groupToken: typeof record.groupToken === "string" ? record.groupToken : undefined,
    cards,
  };
}

function writeAll(all: Record<string, GroupBag>) {
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new Event("nyr-tokens"));
}

function updateBag(slug: string, change: (bag: GroupBag) => void) {
  const all = readAll();
  const bag = all[slug] ?? emptyBag();
  change(bag);
  all[slug] = bag;
  writeAll(all);
  return bag;
}

export function readGroupBag(slug: string): GroupBag {
  if (typeof window === "undefined") return emptyBag();
  return readAll()[slug] ?? emptyBag();
}

export function rememberGroupToken(slug: string, groupToken: string) {
  return updateBag(slug, (bag) => {
    bag.groupToken = groupToken;
  });
}

export function rememberCard(
  slug: string,
  cardId: string,
  token: string,
  displayName: string,
  groupToken?: string,
) {
  return updateBag(slug, (bag) => {
    if (groupToken) bag.groupToken = groupToken;
    bag.cards[cardId] = { token, displayName };
  });
}

export function rememberCardName(slug: string, cardId: string, displayName: string) {
  return updateBag(slug, (bag) => {
    const card = bag.cards[cardId];
    if (card) card.displayName = displayName;
  });
}

let claimKey = "";
let claimSnapshot: { slug: string; token: string }[] = [];

export function storedGroupTokens() {
  if (typeof window === "undefined") return claimSnapshot;
  const raw = localStorage.getItem(KEY) ?? "";
  if (raw === claimKey) return claimSnapshot;
  claimKey = raw;
  const all = readAll();
  claimSnapshot = Object.entries(all).flatMap(([slug, bag]) =>
    bag.groupToken ? [{ slug, token: bag.groupToken }] : [],
  );
  return claimSnapshot;
}

export function forgetGroupToken(slug: string) {
  return updateBag(slug, (bag) => {
    delete bag.groupToken;
  });
}

export function forgetCard(slug: string, cardId: string) {
  return updateBag(slug, (bag) => {
    delete bag.cards[cardId];
  });
}
