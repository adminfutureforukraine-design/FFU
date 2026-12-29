import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { routing } from "@/i18n/routing";
import { BRAND, ogFont, ogSize } from "@/lib/brand";

export const size = ogSize;
export const contentType = "image/png";
export const alt = "Future for Ukraine";

/** Náhled webu pro sociální sítě, v každém jazyce zvlášť. */
export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const t = await getTranslations({ locale });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: BRAND.ink, color: "#fff", fontFamily: "Noto Sans", fontWeight: 700 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 32 }}><div style={{ width: 56, height: 12, background: BRAND.accent }} />Future for Ukraine</div>
        <div style={{ display: "flex", fontSize: 68, lineHeight: 1.15 }}>{t("home.title")}</div>
        <div style={{ display: "flex" }}><div style={{ display: "flex", padding: "18px 36px", borderRadius: 14, background: BRAND.accent, color: BRAND.onAccent, fontSize: 32 }}>{t("nav.donate")}</div></div>
      </div>
    ),
    { ...size, fonts: [await ogFont()] },
  );
}
