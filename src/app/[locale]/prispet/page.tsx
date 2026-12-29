import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { DonateForm } from "@/components/donate-form";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { pickText } from "@/lib/money";
import { alternates } from "@/lib/seo";
import { getMoney } from "@/lib/visitor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("donate");
  return { title: t("title"), alternates: alternates(await getLocale(), "/prispet") };
}

export default async function Donate({ searchParams }: { searchParams: Promise<{ sbirka?: string; castka?: string }> }) {
  const { sbirka, castka } = await searchParams;
  const locale = await getLocale();
  const t = await getTranslations("donate");
  const { currency } = await getMoney(locale);
  const campaigns = (await db.projects())
    .filter((p) => p.status === "active")
    .map((p) => ({ slug: p.slug, title: pickText(p.title, locale).text }));
  const slug = campaigns.find((c) => c.slug === sbirka)?.slug ?? campaigns[0]?.slug;
  const amount = castka === "jina" || /^\d{1,6}$/.test(castka ?? "") ? castka : undefined;
  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-6 px-4 py-10 sm:pb-20">
      <div>
        <p className="mb-2 text-sm text-muted">{t("step", { n: 1 })}</p>
        <h1 className="text-3xl">{t("title")}</h1>
      </div>
      {slug ? <DonateForm key={currency} currency={currency} campaigns={campaigns} slug={slug} amount={amount} demo={isDemo} /> : <p>{t("none")}</p>}
    </div>
  );
}
