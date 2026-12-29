import { hasLocale } from "next-intl";
import { ImageResponse } from "next/og";
import { routing } from "@/i18n/routing";
import { BRAND, ogFont, ogSize } from "@/lib/brand";
import { db } from "@/lib/db";
import { percent, pickText, showCzk } from "@/lib/money";

export const size = ogSize;
export const contentType = "image/png";
export const alt = "Future for Ukraine";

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
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: BRAND.ink, color: "#fff", fontFamily: "Noto Sans", fontWeight: 700 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 32 }}><div style={{ width: 56, height: 12, background: BRAND.accent }} />Future for Ukraine</div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1 }}>{pickText(project.title, locale).text}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", height: 28, borderRadius: 14, background: "#ffffff33", overflow: "hidden" }}>
            <div style={{ display: "flex", width: `${Math.min(p, 100)}%`, background: BRAND.accent }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 40 }}><span>{sum}</span><span>{`${p} %`}</span></div>
        </div>
      </div>
    ),
    { ...size, fonts: [await ogFont()] },
  );
}
