import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { ApiError } from "@/lib/errors";
import { backend } from "@/lib/backend";
import { parseHighlight, type GroupHighlight } from "@/lib/highlight";
import { deletePhoto } from "@/lib/photos";
import { randomSlug } from "@/lib/tokens";

export type Group = {
  id: string;
  slug: string;
  name: string;
  editTokenHash: string;
  ownerId: string | null;
  createdAt: string;
  closedAt: string | null;
  highlight: GroupHighlight | null;
};

export type Account = {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
};

export type Card = {
  id: string;
  groupId: string;
  editTokenHash: string;
  displayName: string;
  answers: Record<string, string>;
  captions: Record<string, string>;
  photoPaths: Record<string, string>;
  createdAt: string;
};

type FileShape = { groups: Group[]; cards: Card[]; accounts: Account[] };

type GroupRow = {
  id: string;
  slug: string;
  name: string;
  edit_token_hash: string;
  owner_id?: string | null;
  created_at: string;
  closed_at?: string | null;
  highlight?: unknown;
};

type AccountRow = {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
};

type CardRow = {
  id: string;
  group_id: string;
  edit_token_hash: string;
  display_name: string;
  answers: unknown;
  captions: unknown;
  photo_paths: unknown;
  created_at: string;
};

export type NewCard = {
  editTokenHash: string;
  displayName: string;
  answers: Record<string, string>;
  captions: Record<string, string>;
  photoPaths: Record<string, string>;
};

const filePath = () => path.join(process.cwd(), "data", "db.json");

let queue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readLocal(): Promise<FileShape> {
  try {
    const raw = await readFile(filePath(), "utf8");
    const parsed = JSON.parse(raw) as FileShape;
    return {
      groups: Array.isArray(parsed.groups) ? parsed.groups.map((group) => asGroup(group)) : [],
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
    };
  } catch {
    return { groups: [], cards: [], accounts: [] };
  }
}

async function writeLocal(data: FileShape) {
  const dir = path.join(process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, "db.json.tmp");
  await writeFile(tmp, JSON.stringify(data));
  await rename(tmp, filePath());
}

function asRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") record[key] = entry;
  }
  return record;
}

function mapGroup(row: GroupRow): Group {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    editTokenHash: row.edit_token_hash,
    ownerId: row.owner_id ?? null,
    createdAt: row.created_at,
    closedAt: row.closed_at ?? null,
    highlight: parseHighlight(row.highlight),
  };
}

function asGroup(group: Partial<Group> & Pick<Group, "id" | "slug" | "name" | "editTokenHash" | "createdAt">): Group {
  return {
    ...group,
    ownerId: group.ownerId ?? null,
    closedAt: group.closedAt ?? null,
    highlight: parseHighlight(group.highlight),
  };
}

function mapAccount(row: AccountRow): Account {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  };
}

function mapCard(row: CardRow): Card {
  return {
    id: row.id,
    groupId: row.group_id,
    editTokenHash: row.edit_token_hash,
    displayName: row.display_name,
    answers: asRecord(row.answers),
    captions: asRecord(row.captions),
    photoPaths: asRecord(row.photo_paths),
    createdAt: row.created_at,
  };
}

function sortCards(cards: Card[]) {
  return [...cards].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function cardRow(groupId: string, input: NewCard, id = randomUUID()): CardRow {
  return {
    id,
    group_id: groupId,
    edit_token_hash: input.editTokenHash,
    display_name: input.displayName,
    answers: input.answers,
    captions: input.captions,
    photo_paths: input.photoPaths,
    created_at: new Date().toISOString(),
  };
}

export async function getGroupBySlug(slug: string): Promise<Group | null> {
  const store = backend();
  if (store.kind === "local") {
    const data = await readLocal();
    const found = data.groups.find((group) => group.slug === slug);
    return found ? asGroup(found) : null;
  }
  const { data, error } = await store.client
    .from("groups")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    console.error(error);
    throw new ApiError(500, "The group could not be opened.");
  }
  return data ? mapGroup(data as GroupRow) : null;
}

export async function listCards(groupId: string): Promise<Card[]> {
  const store = backend();
  if (store.kind === "local") {
    const data = await readLocal();
    return sortCards(data.cards.filter((card) => card.groupId === groupId));
  }
  const { data, error } = await store.client
    .from("cards")
    .select(
      "id, group_id, edit_token_hash, display_name, answers, captions, photo_paths, created_at",
    )
    .eq("group_id", groupId)
    .order("created_at", { ascending: true });
  if (error) {
    console.error(error);
    throw new ApiError(500, "The group could not be opened.");
  }
  return ((data ?? []) as CardRow[]).map(mapCard);
}

export async function getCard(groupId: string, cardId: string): Promise<Card | null> {
  const store = backend();
  if (store.kind === "local") {
    const data = await readLocal();
    return data.cards.find((card) => card.id === cardId && card.groupId === groupId) ?? null;
  }
  const { data, error } = await store.client
    .from("cards")
    .select(
      "id, group_id, edit_token_hash, display_name, answers, captions, photo_paths, created_at",
    )
    .eq("id", cardId)
    .eq("group_id", groupId)
    .maybeSingle();
  if (error) {
    console.error(error);
    throw new ApiError(500, "That reflection could not be opened.");
  }
  return data ? mapCard(data as CardRow) : null;
}

export async function createGroupWithCard(input: {
  name: string;
  ownerId: string;
  groupTokenHash: string;
  card: NewCard;
}): Promise<{ group: Group; card: Card }> {
  const store = backend();
  if (store.kind === "local") {
    return withLock(async () => {
      const data = await readLocal();
      let slug = randomSlug();
      while (data.groups.some((group) => group.slug === slug)) slug = randomSlug();
      const group: Group = {
        id: randomUUID(),
        slug,
        name: input.name,
        editTokenHash: input.groupTokenHash,
        ownerId: input.ownerId,
        createdAt: new Date().toISOString(),
        closedAt: null,
        highlight: null,
      };
      const card = mapCard(cardRow(group.id, input.card));
      data.groups.push(group);
      data.cards.push(card);
      await writeLocal(data);
      return { group, card };
    });
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = randomSlug();
    const groupId = randomUUID();
    const { error } = await store.client.from("groups").insert({
      id: groupId,
      slug,
      name: input.name,
      owner_id: input.ownerId,
      edit_token_hash: input.groupTokenHash,
    });
    if (error) {
      if (error.code === "23505" && attempt < 2) continue;
      console.error(error);
      if (error.code === "42703" || error.code === "PGRST204") {
        throw new ApiError(
          500,
          "Accounts need a database update. Run the new SQL in the Supabase editor, then try again.",
        );
      }
      throw new ApiError(500, "The group could not be saved.");
    }
    const row = cardRow(groupId, input.card);
    const { error: cardError } = await store.client.from("cards").insert(row);
    if (cardError) {
      console.error(cardError);
      await store.client.from("groups").delete().eq("id", groupId);
      throw new ApiError(500, "The reflection could not be saved.");
    }
    const group = await getGroupBySlug(slug);
    const card = await getCard(groupId, row.id);
    if (!group || !card) throw new ApiError(500, "The group could not be saved.");
    return { group, card };
  }
  throw new ApiError(500, "The group could not be saved.");
}

export async function insertCard(groupId: string, input: NewCard): Promise<Card> {
  const store = backend();
  const row = cardRow(groupId, input);
  if (store.kind === "local") {
    return withLock(async () => {
      const data = await readLocal();
      const card = mapCard(row);
      data.cards.push(card);
      await writeLocal(data);
      return card;
    });
  }
  const { error } = await store.client.from("cards").insert(row);
  if (error) {
    console.error(error);
    throw new ApiError(500, "The reflection could not be saved.");
  }
  const card = await getCard(groupId, row.id);
  if (!card) throw new ApiError(500, "The reflection could not be saved.");
  return card;
}

export async function updateCard(
  groupId: string,
  cardId: string,
  input: {
    displayName: string;
    answers: Record<string, string>;
    captions: Record<string, string>;
    photoPaths: Record<string, string>;
  },
) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      const card = data.cards.find((item) => item.id === cardId && item.groupId === groupId);
      if (!card) throw new ApiError(404, "That reflection does not exist.");
      card.displayName = input.displayName;
      card.answers = input.answers;
      card.captions = input.captions;
      card.photoPaths = input.photoPaths;
      await writeLocal(data);
    });
    return;
  }
  const { error } = await store.client
    .from("cards")
    .update({
      display_name: input.displayName,
      answers: input.answers,
      captions: input.captions,
      photo_paths: input.photoPaths,
    })
    .eq("id", cardId)
    .eq("group_id", groupId);
  if (error) {
    console.error(error);
    throw new ApiError(500, "The reflection could not be saved.");
  }
}

export async function setGroupHighlight(groupId: string, highlight: GroupHighlight | null) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      const group = data.groups.find((item) => item.id === groupId);
      if (!group) throw new ApiError(404, "This group does not exist.");
      group.highlight = highlight;
      await writeLocal(data);
    });
    return;
  }
  const { error } = await store.client.from("groups").update({ highlight }).eq("id", groupId);
  if (error) {
    console.error(error);
    if (error.code === "42703" || error.code === "PGRST204") return;
    throw new ApiError(500, "The highlights could not be saved.");
  }
}

export async function setGroupClosed(groupId: string, closedAt: string | null) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      const group = data.groups.find((item) => item.id === groupId);
      if (!group) throw new ApiError(404, "This group does not exist.");
      group.closedAt = closedAt;
      await writeLocal(data);
    });
    return;
  }
  const { error } = await store.client
    .from("groups")
    .update({ closed_at: closedAt })
    .eq("id", groupId);
  if (error) {
    console.error(error);
    throw new ApiError(500, "The group could not be updated.");
  }
}

export async function renameGroup(groupId: string, name: string) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      const group = data.groups.find((item) => item.id === groupId);
      if (!group) throw new ApiError(404, "This group does not exist.");
      group.name = name;
      await writeLocal(data);
    });
    return;
  }
  const { error } = await store.client.from("groups").update({ name }).eq("id", groupId);
  if (error) {
    console.error(error);
    throw new ApiError(500, "The group could not be renamed.");
  }
}

async function removePhotos(cards: Card[]) {
  const names = cards.flatMap((card) => Object.values(card.photoPaths));
  await Promise.all(names.map((name) => deletePhoto(name)));
}

export async function deleteCard(card: Card) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      data.cards = data.cards.filter((item) => item.id !== card.id);
      await writeLocal(data);
    });
  } else {
    const { error } = await store.client.from("cards").delete().eq("id", card.id);
    if (error) {
      console.error(error);
      throw new ApiError(500, "That reflection could not be removed.");
    }
  }
  await removePhotos([card]);
}

export async function deleteGroup(group: Group, cards: Card[]) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      data.groups = data.groups.filter((item) => item.id !== group.id);
      data.cards = data.cards.filter((item) => item.groupId !== group.id);
      await writeLocal(data);
    });
  } else {
    const { error } = await store.client.from("groups").delete().eq("id", group.id);
    if (error) {
      console.error(error);
      throw new ApiError(500, "The group could not be deleted.");
    }
  }
  await removePhotos(cards);
}

export async function findAccountByEmail(email: string): Promise<Account | null> {
  const store = backend();
  if (store.kind === "local") {
    const data = await readLocal();
    return data.accounts.find((account) => account.email === email) ?? null;
  }
  const { data, error } = await store.client
    .from("accounts")
    .select("*")
    .eq("email", email)
    .maybeSingle();
  if (error) {
    console.error(error);
    throw accountSetupError(error);
  }
  return data ? mapAccount(data as AccountRow) : null;
}

export async function getAccountById(id: string): Promise<Account | null> {
  const store = backend();
  if (store.kind === "local") {
    const data = await readLocal();
    return data.accounts.find((account) => account.id === id) ?? null;
  }
  const { data, error } = await store.client.from("accounts").select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error(error);
    throw accountSetupError(error);
  }
  return data ? mapAccount(data as AccountRow) : null;
}

export async function createAccount(email: string, passwordHash: string): Promise<Account> {
  const store = backend();
  const account: Account = {
    id: randomUUID(),
    email,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  if (store.kind === "local") {
    return withLock(async () => {
      const data = await readLocal();
      if (data.accounts.some((item) => item.email === email)) {
        throw new ApiError(409, "That email already has an account. Log in instead.");
      }
      data.accounts.push(account);
      await writeLocal(data);
      return account;
    });
  }
  const { error } = await store.client.from("accounts").insert({
    id: account.id,
    email: account.email,
    password_hash: account.passwordHash,
    created_at: account.createdAt,
  });
  if (error) {
    if (error.code === "23505") {
      throw new ApiError(409, "That email already has an account. Log in instead.");
    }
    console.error(error);
    throw accountSetupError(error);
  }
  return account;
}

export async function listGroupsByOwner(ownerId: string): Promise<Group[]> {
  const store = backend();
  if (store.kind === "local") {
    const data = await readLocal();
    return data.groups
      .filter((group) => group.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const { data, error } = await store.client
    .from("groups")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error(error);
    throw new ApiError(500, "Your groups could not be opened.");
  }
  return ((data ?? []) as GroupRow[]).map(mapGroup);
}

export async function setGroupOwner(groupId: string, ownerId: string) {
  const store = backend();
  if (store.kind === "local") {
    await withLock(async () => {
      const data = await readLocal();
      const group = data.groups.find((item) => item.id === groupId);
      if (!group) throw new ApiError(404, "This group does not exist.");
      if (group.ownerId) throw new ApiError(403, "This group already has an owner.");
      group.ownerId = ownerId;
      await writeLocal(data);
    });
    return;
  }
  const { data, error } = await store.client
    .from("groups")
    .update({ owner_id: ownerId })
    .eq("id", groupId)
    .is("owner_id", null)
    .select("id");
  if (error) {
    console.error(error);
    throw accountSetupError(error);
  }
  if (!data?.length) throw new ApiError(403, "This group already has an owner.");
}

function accountSetupError(error: { code?: string; message?: string }) {
  if (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205"
  ) {
    return new ApiError(
      500,
      "Accounts need a database update. Run the new SQL in the Supabase editor, then try again.",
    );
  }
  return new ApiError(500, "The account could not be saved.");
}
