import { requireGroupOwner } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { fail, json } from "@/lib/http";
import { isSlug, isUuid } from "@/lib/names";
import { deleteCard, getCard, getGroupBySlug } from "@/lib/db";
import { presentCard } from "@/lib/present";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function load(slug: string, cardId: string) {
  if (!isSlug(slug) || !isUuid(cardId)) {
    throw new ApiError(404, "That reflection does not exist.");
  }
  const group = await getGroupBySlug(slug);
  if (!group) throw new ApiError(404, "This group does not exist.");
  const card = await getCard(group.id, cardId);
  if (!card) throw new ApiError(404, "That reflection does not exist.");
  return { group, card };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; cardId: string }> },
) {
  try {
    const { slug, cardId } = await context.params;
    const { group, card } = await load(slug, cardId);
    return json(await presentCard(group, card));
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH() {
  return json({ error: "A shared reflection stays as it was written." }, 403);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slug: string; cardId: string }> },
) {
  try {
    const { slug, cardId } = await context.params;
    const { group, card } = await load(slug, cardId);
    await requireGroupOwner(group);
    await deleteCard(card);
    return json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
