import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AutoRefresh } from "@/components/auto-refresh";
import { Progress } from "@/components/project";
import { Steps } from "@/components/steps";
import { Share } from "@/components/share";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { formatMoney, percent, pickText } from "@/lib/money";
import { absolute } from "@/lib/seo";

export const metadata: Metadata = { robots: { index: false } };

/** ja***@example.com: odkaz na stránku může dárce někomu přeposlat. */
const mask = (email: string) => email.replace(/^([^@]{1,2})[^@]*/, "$1***");

export default async function Thanks({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const id = z.uuid().safeParse((await searchParams).d);
  const donation = id.success ? await db.donation(id.data) : null;
  if (!donation) notFound();
  const locale = await getLocale();
  const t = await getTranslations("thanks");
  const { project } = donation;
  const title = pickText(project.title, locale).text;
  const href = { pathname: "/sbirky/[slug]", params: { slug: project.slug } } as const;
  const shell = "mx-auto my-12 flex w-full max-w-[746px] flex-col gap-5 px-[18px]";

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
      <Steps n={3} />
      <span aria-hidden="true" className="mx-auto grid size-[72px] place-items-center rounded-full bg-success-soft text-success">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <h1 className="text-center text-[32px] sm:text-5xl">{name ? t("titleName", { name }) : t("title")}</h1>
      <p className="text-center text-lg leading-normal text-body">
        {t("text", { amount: formatMoney(donation.amount, donation.currency, locale), title })} {t("sent", { email: mask(donation.email) })}
      </p>
      <div className="panel mt-2 flex flex-col gap-5 p-5 sm:p-9">
      <div className="flex flex-col gap-3">
        <h2 className="text-2xl">{title}</h2>
        <Progress project={project} thick />
        <p className="text-sm text-body">{t("now", { percent: percent(project.raised, project.goal) })}</p>
      </div>
      <h2 className="border-t border-line pt-5 text-xl">{t("share")}</h2>
      <Share url={absolute(locale, href)} title={title} />
      <div className="flex flex-wrap gap-2.5">
        <Link href="/sbirky" className="btn btn-primary grow sm:grow-0">{t("more")}</Link>
        <Link href={href} className="btn btn-outline grow sm:grow-0">{t("retry")}</Link>
      </div>
      </div>
    </div>
  );
}
