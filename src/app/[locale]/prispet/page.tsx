import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { hasBank } from "@/lib/bank";
import { DonateForm } from "@/components/donate-form";
import { Steps } from "@/components/steps";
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
    <div className="mx-auto flex w-full max-w-[806px] flex-col gap-6 px-[18px] py-8 sm:pt-11 sm:pb-20">
      <div className="flex flex-col gap-3">
        <Steps n={1} />
        <h1 className="text-[32px] sm:text-5xl">{t("title")}</h1>
      </div>
      {slug ? <DonateForm key={currency} currency={currency} campaigns={campaigns} slug={slug} amount={amount} demo={isDemo} bank={currency === "CZK" && (await hasBank())} /> : <p>{t("none")}</p>}
    </div>
  );
}
