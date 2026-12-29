import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AutoRefresh } from "@/components/auto-refresh";
import { ClearCart } from "@/components/clear-cart";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { formatMoney, pickText } from "@/lib/money";

export const metadata: Metadata = { robots: { index: false } };

/** ja***@example.com: adresu stránky může zákazník někomu přeposlat. */
const mask = (email: string) => email.replace(/^([^@]{1,2})[^@]*/, "$1***");

export default async function OrderDone({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const id = z.uuid().safeParse((await searchParams).o);
  const order = id.success ? await db.order(id.data) : null;
  if (!order) notFound();
  const locale = await getLocale();
  const t = await getTranslations("shop");
  const shell = "mx-auto my-12 flex w-full max-w-[640px] flex-col gap-5 px-[18px]";

  if (order.status === "pending") {
    return (
      <div className={shell}>
        <AutoRefresh seconds={3} times={20} />
        <h1 className="text-3xl">{t("pendingTitle")}</h1>
        <p role="status" className="text-body">{t("pendingText")}</p>
        <Link href="/kosik" className="link self-start">{t("cart")}</Link>
      </div>
    );
  }
  if (order.status === "cancelled") {
    return (
      <div className={shell}>
        <h1 className="text-3xl">{t("cart")}</h1>
        <p className="text-body">{t("cancelledText")}</p>
        <Link href="/kosik" className="btn btn-primary self-start">{t("cart")}</Link>
      </div>
    );
  }
  return (
    <div className={shell}>
      <ClearCart />
      <span aria-hidden="true" className="enter-photo mx-auto grid size-[72px] place-items-center rounded-full bg-success-soft text-success">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <div className="enter flex flex-col gap-3 text-center">
        <h1 className="text-[32px] sm:text-5xl">{t("thanksTitle")}</h1>
        <p className="text-lg leading-normal text-body">{t("thanksText", { number: String(order.number), email: mask(order.email) })}</p>
        <p className="text-body">{t("thanksNext")}</p>
      </div>
      <div className="panel flex flex-col gap-3 p-5 sm:p-7">
        <ul className="flex flex-col divide-y divide-line">
          {order.items.map((i) => (
            <li key={`${i.slug}-${i.size}`} className="flex justify-between gap-4 py-2.5">
              <span>{i.qty}× {pickText(i.title, locale).text}{i.size && <span className="text-muted uppercase"> ({i.size})</span>}</span>
              <strong className="shrink-0 tabular-nums">{formatMoney(i.price * i.qty, "CZK", locale)}</strong>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-2.5"><span>{t("shipping")}</span><span className="tabular-nums">{formatMoney(order.shippingCzk, "CZK", locale)}</span></li>
          <li className="flex justify-between gap-4 py-2.5 text-lg font-bold"><span>{t("total")}</span><span className="tabular-nums">{formatMoney(order.total, "CZK", locale)}</span></li>
        </ul>
      </div>
      <Link href="/obchod" className="btn btn-outline self-center">{t("continue")}</Link>
    </div>
  );
}
