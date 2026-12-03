import type { Metadata } from "next";
import Link from "next/link";
import { primaryBtn } from "@/components/classes";
import { Frame, Kicker } from "@/components/frame";

export const metadata: Metadata = {
  title: "Read the group",
  robots: { index: false, follow: false },
};

export default async function EditPage({
  params,
}: {
  params: Promise<{ slug: string; cardId: string }>;
}) {
  const { slug } = await params;
  return (
    <Frame>
      <Kicker>Shared page</Kicker>
      <h1 className="mt-3 font-serif text-4xl leading-tight">Reflections stay as they were written.</h1>
      <p className="mt-4 text-lg leading-7 text-muted">
        This link is for adding your year and reading the highlights.
      </p>
      <Link href={`/g/${slug}`} className={`${primaryBtn} mt-8`}>
        See the highlights
      </Link>
    </Frame>
  );
}
