import type { Metadata } from "next";
import { getCard, getGroupBySlug } from "@/lib/db";
import { isSlug, isUuid } from "@/lib/names";
import { CardView } from "@/components/card-view";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; cardId: string }>;
}): Promise<Metadata> {
  const { slug, cardId } = await params;
  if (!isSlug(slug) || !isUuid(cardId)) return { title: "Not found" };
  try {
    const group = await getGroupBySlug(slug);
    if (!group) return { title: "Not found" };
    const card = await getCard(group.id, cardId);
    if (!card) return { title: "Not found" };
    return {
      title: card.displayName,
      description: `A year in ${group.name}.`,
      openGraph: {
        title: card.displayName,
        description: group.name,
        images: [
          {
            url: `/api/groups/${slug}/image`,
            width: 1080,
            height: 1920,
            alt: `${group.name}, our year`,
          },
        ],
      },
    };
  } catch {
    return { title: "Our year" };
  }
}

export default async function CardPage({
  params,
}: {
  params: Promise<{ slug: string; cardId: string }>;
}) {
  const { slug, cardId } = await params;
  return <CardView slug={slug} cardId={cardId} />;
}
