"use client";

import { useSyncExternalStore } from "react";
import { readGroupBag, storedGroupTokens, type GroupBag } from "@/lib/client-tokens";

const emptyBag: GroupBag = { cards: {} };
const emptyClaims: { slug: string; token: string }[] = [];
const snapshots = new Map<string, { raw: string; bag: GroupBag }>();

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("nyr-tokens", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("nyr-tokens", onChange);
  };
}

function bagSnapshot(slug: string) {
  const raw = localStorage.getItem("nyr.tokens.v1") ?? "";
  const cached = snapshots.get(slug);
  if (cached?.raw === raw) return cached.bag;
  const bag = readGroupBag(slug);
  snapshots.set(slug, { raw, bag });
  return bag;
}

export function useGroupBag(slug: string) {
  return useSyncExternalStore(subscribe, () => bagSnapshot(slug), () => emptyBag);
}

export function useStoredGroupTokens() {
  return useSyncExternalStore(subscribe, storedGroupTokens, () => emptyClaims);
}

export function useOrigin() {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

export function useQueryToken() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("popstate", onChange);
      return () => window.removeEventListener("popstate", onChange);
    },
    () => new URLSearchParams(window.location.search).get("t") ?? "",
    () => "",
  );
}

export function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
