import { requireAccount } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { parseGroupNameField, parseReflection } from "@/lib/parse";
import { createGroupWithCard } from "@/lib/db";
import { discardPhotos, uploadPhotos } from "@/lib/uploads";
import { hashToken, randomToken } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const account = await requireAccount();
    const form = await request.formData();
    const name = parseGroupNameField(form);
    const reflection = await parseReflection(form, "required");
    const photoPaths = await uploadPhotos(reflection.photos);
    const groupToken = randomToken();
    const cardToken = randomToken();
    try {
      const created = await createGroupWithCard({
        name,
        ownerId: account.id,
        groupTokenHash: hashToken(groupToken),
        card: {
          editTokenHash: hashToken(cardToken),
          displayName: reflection.displayName,
          answers: reflection.answers,
          captions: reflection.captions,
          photoPaths,
        },
      });
      return json({
        slug: created.group.slug,
        cardId: created.card.id,
        cardToken,
      });
    } catch (error) {
      await discardPhotos(photoPaths);
      throw error;
    }
  } catch (error) {
    return fail(error);
  }
}
