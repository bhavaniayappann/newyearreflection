"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rememberCard } from "@/lib/client-tokens";
import type { CardDetail } from "@/lib/present";
import { quietBtn } from "@/components/classes";
import { Frame } from "@/components/frame";
import { ReflectionForm } from "@/components/reflection-form";
import { useGroupBag, useIsClient, useQueryToken } from "@/components/use-browser";

export function EditCard({ slug, cardId }: { slug: string; cardId: string }) {
  const ready = useIsClient();
  const fromUrl = useQueryToken();
  const stored = useGroupBag(slug).cards[cardId]?.token ?? "";
  const token = fromUrl || stored;
  const [card, setCard] = useState<CardDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void (async () => {
      const response = await fetch(`/api/groups/${slug}/cards/${cardId}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as CardDetail & { error?: string };
      if (!active) return;
      if (!response.ok) {
        if (response.status === 404) setMissing(true);
        else setError(data.error || "That reflection could not be opened.");
        return;
      }
      if (fromUrl) rememberCard(slug, cardId, fromUrl, data.displayName);
      setCard(data);
    })();
    return () => {
      active = false;
    };
  }, [cardId, fromUrl, slug, token]);

  if (ready && !token) {
    return (
      <Frame>
        <h1 className="font-serif text-4xl leading-tight">This edit link needs its private token.</h1>
        <p className="mt-3 text-muted">
          Open the private edit link from the phone where you wrote this, or paste the link you
          saved.
        </p>
        <Link href={`/g/${slug}`} className={`${quietBtn} mt-8`}>
          Back to the group
        </Link>
      </Frame>
    );
  }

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

  if (!ready || !card || !token) {
    return (
      <Frame>
        <p className="text-muted">{error || "Opening your year…"}</p>
      </Frame>
    );
  }

  const answers: Record<string, string> = {};
  const captions: Record<string, string> = {};
  const photoUrls: Record<string, string> = {};
  for (const prompt of card.prompts) {
    if (prompt.kind === "text") answers[prompt.id] = prompt.text;
    else {
      captions[prompt.id] = prompt.text;
      if (prompt.photoUrl) photoUrls[prompt.id] = prompt.photoUrl;
    }
  }

  return (
    <Frame>
      <ReflectionForm
        mode="edit"
        slug={slug}
        cardId={cardId}
        cardToken={token}
        groupName={card.groupName}
        initial={{ displayName: card.displayName, answers, captions, photoUrls }}
      />
    </Frame>
  );
}
