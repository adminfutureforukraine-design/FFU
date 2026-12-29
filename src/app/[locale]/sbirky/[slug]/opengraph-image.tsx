import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasLocale } from "next-intl";
import { ImageResponse } from "next/og";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { percent, pickText, showCzk } from "@/lib/money";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Future for Ukraine";

const font = async (subset: string) => ({
  name: `Inter ${subset}`,
  weight: 700 as const,
  data: await readFile(path.join(process.cwd(), `node_modules/@fontsource/inter/files/inter-${subset}-700-normal.woff`)),
});

/** Náhled pro sdílení na sociálních sítích. Částka v něm je vždy aktuální. */
export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const project = await db.project(slug);
  if (!project) return new Response(null, { status: 404 });
  const p = percent(project.raised, project.goal);
  const sum = `${showCzk(project.raised, "CZK", locale, 1)} / ${showCzk(project.goal, "CZK", locale, 1)}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#fff", color: "#1a1a1a", fontFamily: "Inter latin, Inter latin-ext, Inter cyrillic", fontWeight: 700 }}>
        <div style={{ display: "flex", fontSize: 32 }}>Future for Ukraine</div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1 }}>{pickText(project.title, locale).text}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", height: 28, borderRadius: 14, background: "#d4d4d4", overflow: "hidden" }}>
            <div style={{ display: "flex", width: `${Math.min(p, 100)}%`, background: "#1a1a1a" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 40 }}><span>{sum}</span><span>{`${p} %`}</span></div>
        </div>
      </div>
    ),
    { ...size, fonts: await Promise.all(["latin", "latin-ext", "cyrillic"].map(font)) },
  );
}
