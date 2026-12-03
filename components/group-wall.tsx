"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { YEAR } from "@/lib/prompts";
import type { GroupSummary } from "@/lib/present";
import { countLine } from "@/lib/count";
import { primaryBtn, quietBtn, textBtn } from "@/components/classes";
import { Frame, Kicker } from "@/components/frame";
import { ShareButton, LinkField } from "@/components/share-bar";
import { Dashboard } from "@/components/dashboard";
import { useGroupBag, useOrigin } from "@/components/use-browser";

export function GroupWall({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const origin = useOrigin();
  const bag = useGroupBag(slug);
  const [summary, setSummary] = useState<GroupSummary | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/groups/${slug}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as GroupSummary & { error?: string };
      if (response.status === 404) {
        setMissing(true);
        return;
      }
      if (!response.ok) {
        setError(data.error || "This group could not be opened.");
        return;
      }
      setSummary(data);
    })();
  }, [slug]);

  if (missing) {
    return (
      <Frame>
        <Kicker>{YEAR}</Kicker>
        <h1 className="mt-3 font-serif text-4xl">This group is gone.</h1>
      </Frame>
    );
  }

  if (!summary) {
    return (
      <Frame>
        <p className="text-muted">{error ?? "Opening the group…"}</p>
      </Frame>
    );
  }

  const wrote = Object.keys(bag.cards).length > 0;
  const groupUrl = origin ? `${origin}/g/${slug}` : "";

  return (
    <Frame>
      <Kicker>{YEAR}</Kicker>
      <h1 className="mt-3 font-serif text-5xl leading-none">{summary.name}</h1>
      <p className="mt-3 text-lg text-muted">
        {summary.closed ? "The writing is finished." : `${countLine(summary.count)}. Our year.`}
      </p>
      <p className="mt-2 text-sm leading-6 text-muted">
        {summary.closed
          ? "This is the year, together. Open anyone below to read the whole letter."
          : "Add your year, then read the highlights. This link leaves the group name and every reflection as they are."}
      </p>

      <div className="mt-6 flex flex-col gap-4">
        <ShareButton slug={slug} name={summary.name} />
        {groupUrl ? <LinkField label="Group link" value={groupUrl} /> : null}
      </div>

      {summary.dashboard ? <Dashboard dashboard={summary.dashboard} /> : null}

      {error ? (
        <p className="mt-4 text-accent" role="alert">
          {error}
        </p>
      ) : null}

      <h2 className="mt-10 font-serif text-2xl">Everyone</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {summary.cards.map((card) => (
          <li key={card.id} className="rounded-3xl border border-line bg-card p-3">
            <Link href={`/g/${slug}/${card.id}`} className="flex items-center gap-4">
              {card.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.coverUrl} alt="" className="h-20 w-20 rounded-2xl object-cover" />
              ) : (
                <span className="h-20 w-20 rounded-2xl bg-paper" />
              )}
              <span className="font-serif text-2xl">{card.displayName}</span>
            </Link>
          </li>
        ))}
      </ul>

      {summary.closed ? (
        <Link href={signedIn ? "/mine" : "/login"} className={`${textBtn} mt-8 inline-block`}>
          {signedIn ? "Your groups" : "Start a group for other friends"}
        </Link>
      ) : (
        <div className="sticky bottom-0 -mx-5 mt-8 flex flex-col gap-3 border-t border-line bg-paper/95 px-5 py-4 backdrop-blur">
          <Link href={signedIn ? "/mine" : "/login"} className={`${textBtn} text-center`}>
            {signedIn ? "Your groups" : "Start a group for other friends"}
          </Link>
          {summary.full ? (
            <p className="text-center text-sm text-muted">This group is full.</p>
          ) : (
            <Link href={`/g/${slug}/new`} className={wrote ? quietBtn : primaryBtn}>
              {wrote ? "Add another" : "Add mine"}
            </Link>
          )}
        </div>
      )}
    </Frame>
  );
}
