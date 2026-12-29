import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getFund } from "@/lib/fund";
import { cleanHtml } from "@/lib/html";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shop");
  return { title: t("termsTitle"), alternates: alternates(await getLocale(), "/obchodni-podminky") };
}

/** Obchodní podmínky upravuje správce v Údajích fondu. Jsou česky, závazné znění je české. */
export default async function Terms() {
  const t = await getTranslations("shop");
  const fund = await getFund();
  return (
    <div className="wrap max-w-[800px] py-8 sm:py-12">
      <h1 className="mb-6 text-4xl">{t("termsTitle")}</h1>
      {fund.shopTerms ? (
        <div className="prose-text" lang="cs" dangerouslySetInnerHTML={{ __html: cleanHtml(fund.shopTerms) }} />
      ) : (
        <p className="text-body">{t("termsEmpty", { email: fund.email })}</p>
      )}
    </div>
  );
}
