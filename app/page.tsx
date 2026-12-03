import Link from "next/link";
import { currentAccount } from "@/lib/auth";
import { primaryBtn, quietBtn, textBtn } from "@/components/classes";
import { ReflectionForm } from "@/components/reflection-form";
import { Frame, Kicker } from "@/components/frame";
import { YEAR } from "@/lib/prompts";

export const dynamic = "force-dynamic";

export default async function Home() {
  const account = await currentAccount();
  if (!account) {
    return (
      <Frame>
        <Kicker>{YEAR}</Kicker>
        <h1 className="mt-3 font-serif text-4xl leading-tight">Start a group for your friends.</h1>
        <p className="mt-4 text-lg leading-7 text-muted">
          Log in, write your year, and send one link. Friends who open it add their own year and see
          the highlights. A friend who wants a different circle logs in and starts a new group.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/login" className={primaryBtn}>
            Log in
          </Link>
          <Link href="/login?mode=signup" className={quietBtn}>
            Create an account
          </Link>
        </div>
      </Frame>
    );
  }

  return (
    <Frame>
      <div className="mb-6 flex items-center justify-between gap-4 text-sm text-muted">
        <p className="truncate">{account.email}</p>
        <Link href="/mine" className={textBtn}>
          Your groups
        </Link>
      </div>
      <ReflectionForm mode="create-group" />
    </Frame>
  );
}
