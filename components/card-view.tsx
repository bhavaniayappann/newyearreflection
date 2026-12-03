"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { YEAR } from "@/lib/prompts";
import type { CardDetail } from "@/lib/present";
import { primaryBtn, quietBtn, textBtn } from "@/components/classes";
import { Frame, Kicker } from "@/components/frame";

export function CardView({ slug, cardId }: { slug: string; cardId: string }) {
  const [card, setCard] = useState<CardDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/groups/${slug}/cards/${cardId}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as CardDetail & { error?: string };
      if (response.status === 404) {
        setMissing(true);
        return;
      }
      if (!response.ok) {
        setError(data.error || "That reflection could not be opened.");
        return;
      }
      setCard(data);
    })();
  }, [cardId, slug]);

  if (missing) {
    return (
      <Frame>
        <h1 className="font-serif text-4xl">That reflection is not in this group.</h1>
        <Link href={`/g/${slug}`} className={`${quietBtn} mt-8`}>
          Back to the group
        </Link>
      </Frame>
    );
  }

  if (!card) {
    return (
      <Frame>
        <p className="text-muted">{error || "Opening the year…"}</p>
      </Frame>
    );
  }

  return (
    <Frame>
      <Link href={`/g/${slug}`} className="text-sm font-medium text-accent">
        Everyone in {card.groupName}
      </Link>
      <Kicker>{YEAR}</Kicker>
      <h1 className="mt-3 font-serif text-5xl leading-none">{card.displayName}</h1>
      <div className="mt-10 flex flex-col gap-12">
        {card.prompts.map((prompt) => (
          <section key={prompt.id}>
            <h2 className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
              {prompt.label}
            </h2>
            {prompt.kind === "photo" && prompt.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={prompt.photoUrl}
                alt={prompt.text}
                className="mt-4 max-h-[70vh] w-full rounded-3xl object-cover"
              />
            ) : null}
            <p className="mt-4 font-serif text-2xl leading-snug whitespace-pre-wrap">{prompt.text}</p>
          </section>
        ))}
      </div>
      <div className="mt-12 flex flex-col gap-3">
        <Link href={`/g/${slug}`} className={primaryBtn}>
          See the highlights
        </Link>
        {card.closed ? null : (
          <Link href={`/g/${slug}/new`} className={quietBtn}>
            Add mine
          </Link>
        )}
        <Link href="/login" className={`${textBtn} text-center`}>
          Start a group for other friends
        </Link>
      </div>
    </Frame>
  );
}
