import { ApiError } from "@/lib/errors";
import { fail, json } from "@/lib/http";
import { isSlug } from "@/lib/names";
import { getGroupBySlug, insertCard, listCards } from "@/lib/db";
import { MAX_CARDS } from "@/lib/prompts";
import { parseReflection } from "@/lib/parse";
import { discardPhotos, uploadPhotos } from "@/lib/uploads";
import { hashToken, randomToken } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    if (!isSlug(slug)) throw new ApiError(404, "This group does not exist.");
    const group = await getGroupBySlug(slug);
    if (!group) throw new ApiError(404, "This group does not exist.");
    if (group.closedAt) throw new ApiError(409, "This group is finished.");
    const existing = await listCards(group.id);
    if (existing.length >= MAX_CARDS) throw new ApiError(409, "This group is full.");

    const reflection = await parseReflection(await request.formData(), "required");
    const photoPaths = await uploadPhotos(reflection.photos);
    const cardToken = randomToken();
    try {
      const card = await insertCard(group.id, {
        editTokenHash: hashToken(cardToken),
        displayName: reflection.displayName,
        answers: reflection.answers,
        captions: reflection.captions,
        photoPaths,
      });
      return json({ cardId: card.id, cardToken });
    } catch (error) {
      await discardPhotos(photoPaths);
      throw error;
    }
  } catch (error) {
    return fail(error);
  }
}
