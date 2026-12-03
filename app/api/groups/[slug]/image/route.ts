import { createElement } from "react";
import { ImageResponse } from "next/og";
import { countLine } from "@/lib/count";
import { getGroupBySlug, listCards } from "@/lib/db";
import { isSlug } from "@/lib/names";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!isSlug(slug)) return new Response("Not found", { status: 404 });
  let name = "Our year";
  let written = 0;
  try {
    const group = await getGroupBySlug(slug);
    if (!group) return new Response("Not found", { status: 404 });
    const cards = await listCards(group.id);
    name = group.name;
    written = cards.length;
  } catch (error) {
    console.error(error);
    return new Response("Not found", { status: 500 });
  }
  const fontSize = name.length > 22 ? 72 : 96;

  return new ImageResponse(
    createElement(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "#f3eee6",
          color: "#241c16",
          padding: "96px",
        },
      },
      createElement(
        "div",
        { style: { display: "flex", fontSize: 34, letterSpacing: 6, color: "#8f3d32" } },
        "2026",
      ),
      createElement(
        "div",
        {
          style: {
            display: "flex",
            fontSize,
            lineHeight: 1.05,
            marginTop: 28,
          },
        },
        name,
      ),
      createElement(
        "div",
        { style: { display: "flex", fontSize: 42, marginTop: 28, color: "#6f645b" } },
        "Our year",
      ),
      createElement(
        "div",
        { style: { display: "flex", fontSize: 36, marginTop: 56 } },
        countLine(written),
      ),
    ),
    {
      width: 1080,
      height: 1920,
      headers: { "Cache-Control": "public, max-age=60" },
    },
  );
}
