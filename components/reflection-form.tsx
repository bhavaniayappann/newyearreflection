"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CARD_TOKEN_HEADER } from "@/lib/names";
import { NAME_MAX, PHOTO_PROMPTS, PROMPTS, YEAR, type Prompt } from "@/lib/prompts";
import { rememberCard, rememberCardName } from "@/lib/client-tokens";
import { resizeImage } from "@/lib/resize-image";
import { field, primaryBtn, quietBtn } from "@/components/classes";
import { Kicker } from "@/components/frame";

type Initial = {
  displayName?: string;
  answers?: Record<string, string>;
  captions?: Record<string, string>;
  photoUrls?: Record<string, string>;
};

type Props =
  | { mode: "create-group"; initial?: Initial }
  | { mode: "add-card"; slug: string; groupName: string; initial?: Initial }
  | {
      mode: "edit";
      slug: string;
      cardId: string;
      cardToken: string;
      groupName: string;
      initial?: Initial;
    };

type Step =
  | { type: "group" }
  | { type: "name" }
  | { type: "prompt"; prompt: Prompt };

export function ReflectionForm(props: Props) {
  const router = useRouter();
  const initial = props.initial;
  const [groupName, setGroupName] = useState("");
  const [displayName, setDisplayName] = useState(initial?.displayName ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(initial?.answers ?? {});
  const [captions, setCaptions] = useState<Record<string, string>>(initial?.captions ?? {});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const photoUrls = initial?.photoUrls ?? {};
  const steps = useMemo(() => buildSteps(props.mode), [props.mode]);

  function textOf(prompt: Prompt) {
    return prompt.kind === "text" ? (answers[prompt.id] ?? "") : (captions[prompt.id] ?? "");
  }

  function setText(prompt: Prompt, value: string) {
    if (prompt.kind === "text") setAnswers((current) => ({ ...current, [prompt.id]: value }));
    else setCaptions((current) => ({ ...current, [prompt.id]: value }));
  }

  function validatePrompt(prompt: Prompt) {
    const value = textOf(prompt).trim();
    if (!value) {
      return prompt.kind === "photo" ? "Add a caption." : "Write a little.";
    }
    if (value.length > prompt.max) return "That is a bit long.";
    if (prompt.kind === "photo" && !files[prompt.id] && !photoUrls[prompt.id]) {
      return "Add a photo.";
    }
    return null;
  }

  function validateStep(step: Step) {
    if (step.type === "group") {
      const name = groupName.trim();
      if (!name) return "Name the group.";
      if (name.length > NAME_MAX) return "That group name is too long.";
    }
    if (step.type === "name") {
      const name = displayName.trim();
      if (!name) return "Add your name.";
      if (name.length > NAME_MAX) return "That name is too long.";
    }
    if (step.type === "prompt") return validatePrompt(step.prompt);
    return null;
  }

  async function onPhoto(prompt: Prompt, file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const resized = await resizeImage(file);
      setFiles((current) => ({ ...current, [prompt.id]: resized }));
      setPreviews((current) => {
        const previous = current[prompt.id];
        if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
        return { ...current, [prompt.id]: URL.createObjectURL(resized) };
      });
    } catch {
      setError("Try a JPEG or PNG.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    const form = new FormData();
    if (props.mode === "create-group") form.set("name", groupName.trim());
    form.set("displayName", displayName.trim());
    const answerPayload: Record<string, string> = {};
    const captionPayload: Record<string, string> = {};
    for (const prompt of PROMPTS) {
      const value = textOf(prompt).trim();
      if (prompt.kind === "text") answerPayload[prompt.id] = value;
      else captionPayload[prompt.id] = value;
    }
    form.set("answers", JSON.stringify(answerPayload));
    form.set("captions", JSON.stringify(captionPayload));
    for (const prompt of PHOTO_PROMPTS) {
      const file = files[prompt.id];
      if (file) form.set(prompt.id, file);
    }

    const endpoint =
      props.mode === "create-group"
        ? "/api/groups"
        : props.mode === "add-card"
          ? `/api/groups/${props.slug}/cards`
          : `/api/groups/${props.slug}/cards/${props.cardId}`;

    try {
      const response = await fetch(endpoint, {
        method: props.mode === "edit" ? "PATCH" : "POST",
        body: form,
        headers:
          props.mode === "edit" ? { [CARD_TOKEN_HEADER]: props.cardToken } : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        slug?: string;
        groupToken?: string;
        cardId?: string;
        cardToken?: string;
      };
      if (!response.ok) throw new Error(data.error || "Something went wrong.");
      const name = displayName.trim();
      if (props.mode === "create-group" && data.slug && data.cardId && data.cardToken) {
        rememberCard(data.slug, data.cardId, data.cardToken, name, data.groupToken);
        router.push(`/g/${data.slug}`);
        return;
      }
      if (props.mode === "add-card" && data.cardId && data.cardToken) {
        rememberCard(props.slug, data.cardId, data.cardToken, name);
        router.push(`/g/${props.slug}`);
        return;
      }
      if (props.mode === "edit") {
        rememberCardName(props.slug, props.cardId, name);
        router.push(`/g/${props.slug}/${props.cardId}`);
        return;
      }
      throw new Error("Something went wrong.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setBusy(false);
    }
  }

  async function goNext() {
    const problem = validateStep(steps[index]);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    if (index < steps.length - 1) {
      setIndex(index + 1);
      return;
    }
    await submit();
  }

  async function saveAll() {
    if (!displayName.trim()) {
      setError("Add your name.");
      return;
    }
    for (const prompt of PROMPTS) {
      const problem = validatePrompt(prompt);
      if (problem) {
        setError(`${prompt.label}: ${problem}`);
        return;
      }
    }
    await submit();
  }

  if (props.mode === "edit") {
    return (
      <div className="flex flex-col gap-8">
        <div>
          <Kicker>{YEAR}</Kicker>
          <h1 className="mt-3 font-serif text-4xl leading-tight">Edit your year</h1>
          <p className="mt-2 text-muted">Changes stay in {props.groupName}.</p>
        </div>
        <label className="block">
          <span className="mb-2 block text-sm text-muted">Your name</span>
          <input
            className={field}
            maxLength={NAME_MAX}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>
        {PROMPTS.map((prompt) => (
          <PromptFields
            key={prompt.id}
            prompt={prompt}
            value={textOf(prompt)}
            preview={previews[prompt.id] || photoUrls[prompt.id]}
            busy={busy}
            onText={(value) => setText(prompt, value)}
            onPhoto={(file) => void onPhoto(prompt, file)}
          />
        ))}
        {error ? (
          <p className="text-accent" role="alert">
            {error}
          </p>
        ) : null}
        <button type="button" className={primaryBtn} disabled={busy} onClick={() => void saveAll()}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    );
  }

  const step = steps[index];
  const last = index === steps.length - 1;

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void goNext();
      }}
    >
      {props.mode === "create-group" && index === 0 ? (
        <div className="mb-8">
          <Kicker>{YEAR}</Kicker>
          <h1 className="mt-3 font-serif text-4xl leading-tight">Write your year, then pass the link.</h1>
          <p className="mt-3 text-lg leading-7 text-muted">
            Only the friends you send this link can see this circle. They add their year and see the
            highlights. A different set of friends starts from its own login.
          </p>
        </div>
      ) : (
        <div className="mb-8">
          <Kicker>{progressLabel(step)}</Kicker>
          {props.mode === "add-card" && index === 0 ? (
            <h1 className="mt-3 font-serif text-4xl leading-tight">Add yours to {props.groupName}</h1>
          ) : null}
        </div>
      )}

      {step.type === "group" ? (
        <label className="block">
          <span className="font-serif text-3xl leading-tight">Name the group</span>
          <input
            className={`${field} mt-4`}
            maxLength={NAME_MAX}
            placeholder="New Year, us"
            value={groupName}
            autoFocus
            onChange={(event) => setGroupName(event.target.value)}
          />
        </label>
      ) : null}

      {step.type === "name" ? (
        <label className="block">
          <span className="font-serif text-3xl leading-tight">Your name</span>
          <input
            className={`${field} mt-4`}
            maxLength={NAME_MAX}
            placeholder="What friends call you"
            value={displayName}
            autoFocus
            autoComplete="name"
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>
      ) : null}

      {step.type === "prompt" ? (
        <PromptFields
          prompt={step.prompt}
          value={textOf(step.prompt)}
          preview={previews[step.prompt.id] || photoUrls[step.prompt.id]}
          busy={busy}
          heading
          onText={(value) => setText(step.prompt, value)}
          onPhoto={(file) => void onPhoto(step.prompt, file)}
        />
      ) : null}

      {error ? (
        <p className="mt-4 text-accent" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex flex-col gap-3">
        <button type="submit" className={primaryBtn} disabled={busy}>
          {busy ? "Saving…" : last ? finishLabel(props.mode) : "Continue"}
        </button>
        {index > 0 ? (
          <button
            type="button"
            className={quietBtn}
            disabled={busy}
            onClick={() => {
              setError(null);
              setIndex(index - 1);
            }}
          >
            Back
          </button>
        ) : null}
      </div>
    </form>
  );
}

function PromptFields({
  prompt,
  value,
  preview,
  busy,
  heading,
  onText,
  onPhoto,
}: {
  prompt: Prompt;
  value: string;
  preview?: string;
  busy: boolean;
  heading?: boolean;
  onText: (value: string) => void;
  onPhoto: (file: File | undefined) => void;
}) {
  const labelClass = heading
    ? "font-serif text-3xl leading-tight"
    : "font-serif text-2xl leading-tight";
  return (
    <fieldset className="flex flex-col gap-4" disabled={busy}>
      <legend className={labelClass}>{prompt.label}</legend>
      {prompt.kind === "photo" ? (
        <div className="flex flex-col gap-3">
          {preview ? (
            // Signed or local preview URLs are short-lived and not in next/image config.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="max-h-[50vh] w-full rounded-3xl object-cover" />
          ) : (
            <div className="flex h-40 items-center justify-center rounded-3xl border border-dashed border-line bg-card text-muted">
              A photo from the year
            </div>
          )}
          <label className={`${quietBtn} cursor-pointer`}>
            <input
              className="sr-only"
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                onPhoto(file);
              }}
            />
            {preview ? "Replace photo" : "Choose a photo"}
          </label>
        </div>
      ) : null}
      {prompt.kind === "text" ? (
        <textarea
          className={`${field} resize-y ${prompt.max > 200 ? "min-h-40" : "min-h-24"}`}
          maxLength={prompt.max}
          placeholder={prompt.hint}
          value={value}
          autoFocus={heading}
          onChange={(event) => onText(event.target.value)}
        />
      ) : (
        <input
          className={field}
          maxLength={prompt.max}
          placeholder={prompt.hint}
          value={value}
          onChange={(event) => onText(event.target.value)}
        />
      )}
      <span className="text-sm text-muted">
        {value.trim().length}/{prompt.max}
      </span>
    </fieldset>
  );
}

function buildSteps(mode: Props["mode"]): Step[] {
  const steps: Step[] = [];
  if (mode === "create-group") steps.push({ type: "group" });
  if (mode !== "edit") steps.push({ type: "name" });
  for (const prompt of PROMPTS) steps.push({ type: "prompt", prompt });
  return steps;
}

function progressLabel(step: Step) {
  if (step.type === "group") return "The group";
  if (step.type === "name") return "Your name";
  const number = PROMPTS.findIndex((prompt) => prompt.id === step.prompt.id) + 1;
  return `Prompt ${number} of ${PROMPTS.length}`;
}

function finishLabel(mode: Props["mode"]) {
  if (mode === "create-group") return "Finish and share";
  if (mode === "add-card") return "Add to the group";
  return "Save";
}
