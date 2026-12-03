import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { listCards, listGroupsByOwner } from "@/lib/db";
import { Frame, Kicker } from "@/components/frame";
import { MyGroups } from "@/components/my-groups";
import { YEAR } from "@/lib/prompts";

export const dynamic = "force-dynamic";

export default async function MinePage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/mine");
  const owned = await listGroupsByOwner(account.id);
  const groups = await Promise.all(
    owned.map(async (group) => {
      const cards = await listCards(group.id);
      return {
        slug: group.slug,
        name: group.name,
        closed: Boolean(group.closedAt),
        count: cards.length,
        people: cards.map((card) => ({ id: card.id, displayName: card.displayName })),
      };
    }),
  );

  return (
    <Frame>
      <Kicker>{YEAR}</Kicker>
      <div className="mt-3">
        <MyGroups
          key={groups.map((group) => `${group.slug}:${group.name}:${group.closed}:${group.count}`).join("|")}
          email={account.email}
          groups={groups}
        />
      </div>
    </Frame>
  );
}
