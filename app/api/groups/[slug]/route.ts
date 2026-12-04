import { requireGroupOwner } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { fail, json } from "@/lib/http";
import { isSlug } from "@/lib/names";
import { deleteGroup, getGroupBySlug, listCards, renameGroup, setGroupClosed, setGroupHighlight } from "@/lib/db";
import { writeHighlight } from "@/lib/highlight";
import { presentGroup } from "@/lib/present";
import { parseGroupName } from "@/lib/parse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function load(slug: string) {
  if (!isSlug(slug)) throw new ApiError(404, "This group does not exist.");
  const group = await getGroupBySlug(slug);
  if (!group) throw new ApiError(404, "This group does not exist.");
  const cards = await listCards(group.id);
  return { group, cards };
}

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const { group, cards } = await load(slug);
    return json(await presentGroup(group, cards));
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const { group, cards } = await load(slug);
    await requireGroupOwner(group);
    const body = (await request.json().catch(() => null)) as {
      name?: unknown;
      closed?: unknown;
    } | null;
    if (typeof body?.name !== "string" && typeof body?.closed !== "boolean") {
      throw new ApiError(400, "Nothing to change.");
    }
    let next = group;
    if (typeof body?.name === "string") {
      const name = parseGroupName(body.name);
      await renameGroup(group.id, name);
      next = { ...next, name };
    }
    let notice: string | undefined;
    if (typeof body?.closed === "boolean") {
      if (body.closed && cards.length === 0) {
        throw new ApiError(400, "Someone needs to write before the group can close.");
      }
      const closedAt = body.closed ? new Date().toISOString() : null;
      await setGroupClosed(group.id, closedAt);
      next = { ...next, closedAt };
      if (body.closed) {
        const written = await writeHighlight(group.highlight?.givenName ?? next.name, cards);
        if (written.ok) {
          await renameGroup(group.id, written.highlight.name);
          await setGroupHighlight(group.id, written.highlight);
          next = { ...next, name: written.highlight.name, highlight: written.highlight };
        } else if (written.reason === "missing") {
          notice = "The group is finished. Add OPENAI_API_KEY in Vercel, then finish it again, to write the name, mood, and words.";
        } else {
          notice = "The group is finished. The highlights stayed with the words you wrote, because that writing step did not finish.";
        }
      } else if (group.highlight && next.name === group.highlight.name) {
        await renameGroup(group.id, group.highlight.givenName);
        await setGroupHighlight(group.id, null);
        next = { ...next, name: group.highlight.givenName, highlight: null };
      } else {
        await setGroupHighlight(group.id, null);
        next = { ...next, highlight: null };
      }
    }
    return json({ ...(await presentGroup(next, cards)), notice });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const { group, cards } = await load(slug);
    await requireGroupOwner(group);
    await deleteGroup(group, cards);
    return json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
