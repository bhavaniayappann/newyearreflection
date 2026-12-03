"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { YEAR } from "@/lib/prompts";
import { field, primaryBtn, textBtn } from "@/components/classes";
import { Kicker } from "@/components/frame";

export function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [mode, setMode] = useState(search.get("mode") === "signup" ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Try again.");
      setBusy(false);
      return;
    }
    const next = search.get("next");
    const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    router.push(dest);
    router.refresh();
  }

  return (
    <form className="flex flex-1 flex-col" onSubmit={(event) => void submit(event)}>
      <Kicker>{YEAR}</Kicker>
      <h1 className="mt-3 font-serif text-4xl leading-tight">
        {mode === "signup" ? "Create your account" : "Log in"}
      </h1>
      <p className="mt-3 text-lg leading-7 text-muted">
        Your account holds the groups you start. A link from a friend stays a separate circle.
      </p>
      <label className="mt-8 block">
        <span className="mb-1 block text-sm text-muted">Email</span>
        <input
          className={field}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      <label className="mt-4 block">
        <span className="mb-1 block text-sm text-muted">Password</span>
        <input
          className={field}
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          minLength={8}
          maxLength={72}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>
      {error ? (
        <p className="mt-4 text-accent" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className={`${primaryBtn} mt-8`} disabled={busy}>
        {busy ? "Saving…" : mode === "signup" ? "Create account" : "Log in"}
      </button>
      <button
        type="button"
        className={`${textBtn} mt-4`}
        onClick={() => {
          setMode(mode === "signup" ? "login" : "signup");
          setError(null);
        }}
      >
        {mode === "signup" ? "I already have an account" : "I need an account"}
      </button>
      <Link href="/" className={`${textBtn} mt-6`}>
        Back
      </Link>
    </form>
  );
}
