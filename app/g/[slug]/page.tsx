import type { Metadata } from "next";
import { currentAccount } from "@/lib/auth";
import { countLine } from "@/lib/count";
import { getGroupBySlug, listCards } from "@/lib/db";
import { isSlug } from "@/lib/names";
import { GroupWall } from "@/components/group-wall";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isSlug(slug)) return { title: "Not found" };
  try {
    const group = await getGroupBySlug(slug);
    if (!group) return { title: "Not found" };
    const cards = await listCards(group.id);
    const line = countLine(cards.length);
    return {
      title: group.name,
      description: `${line}. Our year.`,
      openGraph: {
        title: group.name,
        description: `Our year. ${line}.`,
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

export default async function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const account = await currentAccount();
  return <GroupWall slug={slug} signedIn={Boolean(account)} />;
}
