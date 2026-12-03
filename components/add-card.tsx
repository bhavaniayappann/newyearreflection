"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { GroupSummary } from "@/lib/present";
import { quietBtn } from "@/components/classes";
import { Frame } from "@/components/frame";
import { ReflectionForm } from "@/components/reflection-form";

export function AddCard({ slug }: { slug: string }) {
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
        setError(data.error || "The group could not be opened.");
        return;
      }
      setSummary(data);
    })();
  }, [slug]);

  if (missing) {
    return (
      <Frame>
        <h1 className="font-serif text-4xl">This link does not open a group.</h1>
        <Link href="/" className={`${quietBtn} mt-8`}>
          Start one
        </Link>
      </Frame>
    );
  }

  if (!summary) {
    return (
      <Frame>
        <p className="text-muted">{error || "Opening the group…"}</p>
      </Frame>
    );
  }

  if (summary.closed) {
    return (
      <Frame>
        <h1 className="font-serif text-4xl leading-tight">{summary.name} is finished.</h1>
        <p className="mt-3 text-muted">The shared page of pictures and words is open.</p>
        <Link href={`/g/${slug}`} className={`${quietBtn} mt-8`}>
          See the group
        </Link>
      </Frame>
    );
  }

  if (summary.full) {
    return (
      <Frame>
        <h1 className="font-serif text-4xl">{summary.name} is full.</h1>
        <Link href={`/g/${slug}`} className={`${quietBtn} mt-8`}>
          Back to the group
        </Link>
      </Frame>
    );
  }

  return (
    <Frame>
      <ReflectionForm mode="add-card" slug={slug} groupName={summary.name} />
    </Frame>
  );
}
