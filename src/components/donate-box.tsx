"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/routing";
import type { Currency } from "@/lib/db/types";
import { DEFAULT_AMOUNT, formatMoney, PRESETS } from "@/lib/money";

/** Výběr částky na detailu sbírky. Pokračuje na formulář s předvyplněnou částkou. */
export function DonateBox({ slug, currency }: { slug: string; currency: Currency }) {
  const t = useTranslations("campaign");
  const locale = useLocale();
  const [amount, setAmount] = useState<number | null>(DEFAULT_AMOUNT[currency]);
  const label = (n: number) => formatMoney(n * 100, currency, locale);
  const options = [...PRESETS[currency].slice(0, 3), null];
  return (
    <>
      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold">{t("pick")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {options.map((n) => (
            <label key={n ?? "other"} className="flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-field px-2 text-center font-semibold has-checked:border-ink has-checked:bg-soft has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
              <input type="radio" name="amount" className="sr-only" checked={amount === n} onChange={() => setAmount(n)} />
              {n === null ? t("other") : label(n)}
            </label>
          ))}
        </div>
      </fieldset>
      <Link href={{ pathname: "/prispet", query: { sbirka: slug, ...(amount ? { castka: amount } : { castka: "jina" }) } }} className="btn btn-primary min-h-14 text-[17px]">
        {amount ? t("give", { amount: label(amount) }) : t("giveOther")}
      </Link>
    </>
  );
}
