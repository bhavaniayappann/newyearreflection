import type { Metadata } from "next";
import { AddCard } from "@/components/add-card";

export const metadata: Metadata = {
  title: "Add yours",
  robots: { index: false, follow: false },
};

export default async function NewCardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <AddCard slug={slug} />;
}
