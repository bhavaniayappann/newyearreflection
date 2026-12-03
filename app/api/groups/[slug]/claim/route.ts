import { currentAccount } from "@/lib/auth";
import { getGroupBySlug, setGroupOwner } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { fail, json } from "@/lib/http";
import { isSlug } from "@/lib/names";
import { tokensMatch } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const account = await currentAccount();
    if (!account) throw new ApiError(401, "Log in to keep this group.");
    const { slug } = await context.params;
    if (!isSlug(slug)) throw new ApiError(404, "This group does not exist.");
    const group = await getGroupBySlug(slug);
    if (!group) throw new ApiError(404, "This group does not exist.");
    if (group.ownerId === account.id) return json({ ok: true });
    if (group.ownerId) throw new ApiError(403, "This group already has an owner.");
    const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
    const token = typeof body?.token === "string" ? body.token : null;
    if (!tokensMatch(token, group.editTokenHash)) {
      throw new ApiError(403, "This phone did not start that group.");
    }
    await setGroupOwner(group.id, account.id);
    return json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
