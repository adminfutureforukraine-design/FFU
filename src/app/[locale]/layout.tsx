import "../globals.css";
import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { routing } from "@/i18n/routing";
import { isLive, siteUrl } from "@/lib/env";
import { getMoney } from "@/lib/visitor";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#123955" };

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "site" });
  return {
    metadataBase: new URL(siteUrl),
    title: { default: t("name"), template: `%s | ${t("name")}` },
    description: t("description"),
    openGraph: { siteName: t("name"), locale, type: "website" },
    robots: isLive ? undefined : { index: false, follow: false },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { currency } = await getMoney(locale);
  // Do prohlížeče jdou jen texty, které potřebují klientské komponenty.
  const { nav, campaign, donate, errors, share, error, shop, bank } = await getMessages();
  return (
    <html lang={locale}>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider messages={{ nav, campaign, donate, errors, share, error, shop, bank }}>
          <Header currency={currency} />
          <main id="obsah" className="flex-1">{children}</main>
          <Footer />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
