import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Steps } from "@/components/steps";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { formatMoney, pickText } from "@/lib/money";
import { finishDemoOrder, finishDemoPayment } from "../actions";

/** Zkušební platební stránka pro dary (?d=) i objednávky z e-shopu (?o=). Jen v testovací verzi. */
export default async function DemoPayment({ searchParams }: { searchParams: Promise<{ d?: string; o?: string }> }) {
  const query = await searchParams;
  if (!isDemo) notFound();
  const locale = await getLocale();
  const t = await getTranslations("demoPay");
  const shell = "mx-auto my-8 flex w-[calc(100%-36px)] max-w-[540px] flex-col gap-5 sm:my-12";

  const orderId = z.uuid().safeParse(query.o);
  if (orderId.success) {
    const order = await db.order(orderId.data);
    if (!order) notFound();
    const amount = formatMoney(order.total, "CZK", locale);
    return (
      <form action={finishDemoOrder} className={shell}>
        <input type="hidden" name="id" value={order.id} />
        <h1 className="text-3xl">{t("title")}</h1>
        <p className="text-body">{t("text")}</p>
        <div className="flex items-baseline justify-between gap-4 rounded-card bg-soft p-5">
          <span>E-shop #{order.number}</span>
          <strong className="shrink-0 text-xl">{amount}</strong>
        </div>
        <button name="result" value="paid" className="btn btn-primary">{t("pay", { amount })}</button>
        <button name="result" value="cancel" className="btn btn-outline">{t("cancel")}</button>
      </form>
    );
  }

  const id = z.uuid().safeParse(query.d);
  if (!id.success) notFound();
  const donation = await db.donation(id.data);
  if (!donation) notFound();
  const amount = formatMoney(donation.amount, donation.currency, locale);
  return (
    <form action={finishDemoPayment} className={shell}>
      <input type="hidden" name="id" value={donation.id} />
      <input type="hidden" name="locale" value={locale} />
      <Steps n={2} />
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
