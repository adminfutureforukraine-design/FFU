import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AutoRefresh } from "@/components/auto-refresh";
import { Progress } from "@/components/project";
import { Share } from "@/components/share";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { formatMoney, percent, pickText } from "@/lib/money";
import { absolute } from "@/lib/seo";

export const metadata: Metadata = { robots: { index: false } };

/** ja***@example.com: odkaz na stránku může dárce někomu přeposlat. */
const mask = (email: string) => email.replace(/^(.{1,2})[^@]*/, "$1***");

export default async function Thanks({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const id = z.uuid().safeParse((await searchParams).d);
  const donation = id.success ? await db.donation(id.data) : null;
  if (!donation) notFound();
  const locale = await getLocale();
  const t = await getTranslations("thanks");
  const s = await getTranslations("donate");
  const { project } = donation;
  const title = pickText(project.title, locale).text;
  const href = { pathname: "/sbirky/[slug]", params: { slug: project.slug } } as const;
  const shell = "mx-auto my-12 flex w-full max-w-[600px] flex-col gap-5 px-4";

  if (donation.status === "pending") {
    return (
      <div className={shell}>
        <AutoRefresh seconds={3} times={20} />
        <h1 className="text-3xl">{t("pendingTitle")}</h1>
        <p className="text-body" role="status">{t("pendingText")}</p>
        <Link href={href} className="link self-start">{t("retry")}</Link>
      </div>
    );
  }
  const name = donation.name?.split(" ")[0];
  return (
    <div className={shell}>
      <p className="text-sm text-muted">{s("step", { n: 3 })}</p>
      <h1 className="text-4xl">{name ? t("titleName", { name }) : t("title")}</h1>
      <p className="text-lg leading-normal text-body">
        {t("text", { amount: formatMoney(donation.amount, donation.currency, locale), title })} {t("sent", { email: mask(donation.email) })}
      </p>
      <div className="flex flex-col gap-2">
        <Progress project={project} thick />
        <p className="text-sm text-body">{t("now", { percent: percent(project.raised, project.goal) })}</p>
      </div>
      <h2 className="mt-3 text-lg">{t("share")}</h2>
      <Share url={absolute(locale, href)} title={title} />
      <Link href="/sbirky" className="link self-start">{t("more")}</Link>
    </div>
  );
}
