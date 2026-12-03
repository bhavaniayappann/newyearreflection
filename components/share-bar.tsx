"use client";

import { useState } from "react";
import { field, primaryBtn } from "@/components/classes";

export function ShareButton({ slug, name }: { slug: string; name: string }) {
  const [note, setNote] = useState<string | null>(null);

  async function share() {
    const url = `${window.location.origin}/g/${slug}`;
    const payload = { title: name, text: "Our year", url };
    try {
      const response = await fetch(`/api/groups/${slug}/image`);
      if (response.ok && navigator.canShare) {
        const file = new File([await response.blob()], "our-year.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ ...payload, files: [file] });
          return;
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied");
    } catch {
      setNote("Select the link below and copy it");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" className={primaryBtn} onClick={() => void share()}>
        Share
      </button>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </div>
  );
}

export function LinkField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      <span className="flex gap-2">
        <input
          readOnly
          value={value}
          className={field}
          onFocus={(event) => event.currentTarget.select()}
        />
        <button
          type="button"
          className="shrink-0 rounded-full border border-line bg-card px-4 text-sm font-medium"
          onClick={() => {
            void navigator.clipboard.writeText(value).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </span>
    </label>
  );
}
