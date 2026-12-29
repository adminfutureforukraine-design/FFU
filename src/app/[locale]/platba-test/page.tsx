import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { formatMoney, pickText } from "@/lib/money";
import { finishDemoPayment } from "../actions";

export default async function DemoPayment({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const id = z.uuid().safeParse((await searchParams).d);
  if (!isDemo || !id.success) notFound();
  const donation = await db.donation(id.data);
  if (!donation) notFound();
  const locale = await getLocale();
  const t = await getTranslations("demoPay");
  const s = await getTranslations("donate");
  const amount = formatMoney(donation.amount, donation.currency, locale);
  return (
    <form action={finishDemoPayment} className="mx-auto my-12 flex w-full max-w-[480px] flex-col gap-5 px-4">
      <input type="hidden" name="id" value={donation.id} />
      <input type="hidden" name="locale" value={locale} />
      <p className="text-sm text-muted">{s("step", { n: 2 })}</p>
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="text-body">{t("text")}</p>
      <div className="flex items-baseline justify-between gap-4 rounded-card bg-soft p-5">
        <span>{t("for", { title: pickText(donation.project.title, locale).text })}</span>
        <strong className="shrink-0 text-xl">{amount}</strong>
      </div>
      <button name="result" value="paid" className="btn btn-primary">{t("pay", { amount })}</button>
      <button name="result" value="cancel" className="btn btn-outline">{t("cancel")}</button>
    </form>
  );
}
