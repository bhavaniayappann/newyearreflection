"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { forgetGroupToken } from "@/lib/client-tokens";
import { field, primaryBtn, quietBtn, textBtn } from "@/components/classes";
import { LinkField } from "@/components/share-bar";
import { useOrigin, useStoredGroupTokens } from "@/components/use-browser";

export type MineGroup = {
  slug: string;
  name: string;
  closed: boolean;
  count: number;
  people: { id: string; displayName: string }[];
};

export function MyGroups({ email, groups }: { email: string; groups: MineGroup[] }) {
  const router = useRouter();
  const origin = useOrigin();
  const claims = useStoredGroupTokens();
  const [rows, setRows] = useState(groups);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function claim() {
    setBusy("claim");
    setError(null);
    const failures: string[] = [];
    for (const item of claims) {
      const response = await fetch(`/api/groups/${item.slug}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: item.token }),
      });
      if (response.ok) forgetGroupToken(item.slug);
      else {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        failures.push(data.error || "One group stayed where it was.");
      }
    }
    setBusy(null);
    if (failures.length) setError(failures[0]);
    router.refresh();
  }

  async function patch(slug: string, body: { name?: string; closed?: boolean }) {
    setBusy(slug);
    setError(null);
    const response = await fetch(`/api/groups/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
      name?: string;
      closed?: boolean;
      notice?: string;
    };
    setBusy(null);
    if (!response.ok) {
      setError(data.error || "That change did not save.");
      return;
    }
    setError(data.notice ?? null);
    setRows((current) =>
      current.map((group) =>
        group.slug === slug
          ? { ...group, name: data.name ?? group.name, closed: data.closed ?? group.closed }
          : group,
      ),
    );
  }

  async function removeGroup(slug: string, name: string) {
    if (!window.confirm(`Delete ${name}? The reflections and photos go with it.`)) return;
    setBusy(slug);
    setError(null);
    const response = await fetch(`/api/groups/${slug}`, { method: "DELETE" });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!response.ok) {
      setError(data.error || "The group could not be deleted.");
      return;
    }
    setRows((current) => current.filter((group) => group.slug !== slug));
    router.refresh();
  }

  async function removePerson(slug: string, cardId: string, displayName: string) {
    if (!window.confirm(`Remove ${displayName} from this group?`)) return;
    setBusy(cardId);
    setError(null);
    const response = await fetch(`/api/groups/${slug}/cards/${cardId}`, { method: "DELETE" });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!response.ok) {
      setError(data.error || "That reflection could not be removed.");
      return;
    }
    setRows((current) =>
      current.map((group) =>
        group.slug === slug
          ? {
              ...group,
              count: Math.max(0, group.count - 1),
              people: group.people.filter((person) => person.id !== cardId),
            }
          : group,
      ),
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4 text-sm text-muted">
        <p className="truncate">{email}</p>
        <button type="button" className={textBtn} onClick={() => void logout()}>
          Log out
        </button>
      </div>
      <h1 className="mt-3 font-serif text-4xl leading-tight">Your groups</h1>
      <p className="mt-3 text-lg leading-7 text-muted">
        Each group is its own circle. Sending a link lets those friends read that group and add their
        year. It does not add them to any other group.
      </p>
      <Link href="/" className={`${primaryBtn} mt-8`}>
        Start another group
      </Link>

      {claims.length > 0 ? (
        <button type="button" className={`${quietBtn} mt-3`} disabled={busy === "claim"} onClick={() => void claim()}>
          {busy === "claim" ? "Attaching…" : "Attach a group started on this phone"}
        </button>
      ) : null}

      {error ? (
        <p className="mt-4 text-accent" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="mt-10 flex flex-col gap-8">
        {rows.length === 0 ? <li className="text-muted">No groups yet.</li> : null}
        {rows.map((group) => (
          <GroupRow
            key={group.slug}
            group={group}
            url={origin ? `${origin}/g/${group.slug}` : ""}
            busy={busy}
            onPatch={patch}
            onRemoveGroup={removeGroup}
            onRemovePerson={removePerson}
          />
        ))}
      </ul>
    </div>
  );
}

function GroupRow({
  group,
  url,
  busy,
  onPatch,
  onRemoveGroup,
  onRemovePerson,
}: {
  group: MineGroup;
  url: string;
  busy: string | null;
  onPatch: (slug: string, body: { name?: string; closed?: boolean }) => Promise<void>;
  onRemoveGroup: (slug: string, name: string) => Promise<void>;
  onRemovePerson: (slug: string, cardId: string, displayName: string) => Promise<void>;
}) {
  const [name, setName] = useState(group.name);

  return (
    <li className="rounded-3xl border border-line bg-card p-4">
      <Link href={`/g/${group.slug}`} className="font-serif text-3xl">
        {group.name}
      </Link>
      <p className="mt-1 text-sm text-muted">
        {group.count} {group.count === 1 ? "person" : "people"}
        {group.closed ? " · writing finished" : ""}
      </p>
      {url ? (
        <div className="mt-4">
          <LinkField label="Group link" value={url} />
        </div>
      ) : null}
      <label className="mt-4 block">
        <span className="mb-1 block text-sm text-muted">Group name</span>
        <input className={field} maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button
        type="button"
        className={`${quietBtn} mt-3`}
        disabled={busy === group.slug}
        onClick={() => void onPatch(group.slug, { name })}
      >
        Save name
      </button>
      <button
        type="button"
        className={`${quietBtn} mt-3`}
        disabled={busy === group.slug}
        onClick={() => void onPatch(group.slug, { closed: !group.closed })}
      >
        {group.closed ? "Open the group again" : "We're done"}
      </button>
      {group.closed ? (
        <button
          type="button"
          className={`${quietBtn} mt-3`}
          disabled={busy === group.slug}
          onClick={() => void onPatch(group.slug, { closed: true })}
        >
          Write the highlights
        </button>
      ) : (
        <p className="mt-3 text-sm leading-6 text-muted">
          Finishing reads what everyone wrote and chooses a name, a mood, and the words. The pictures
          stay the ones people uploaded, arranged from their captions.
        </p>
      )}
      <ul className="mt-4 flex flex-col gap-2">
        {group.people.map((person) => (
          <li key={person.id} className="flex items-center justify-between gap-3">
            <span>{person.displayName}</span>
            <button
              type="button"
              className={textBtn}
              disabled={busy === person.id}
              onClick={() => void onRemovePerson(group.slug, person.id, person.displayName)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={`${textBtn} mt-4`}
        disabled={busy === group.slug}
        onClick={() => void onRemoveGroup(group.slug, group.name)}
      >
        Delete group
      </button>
    </li>
  );
}
