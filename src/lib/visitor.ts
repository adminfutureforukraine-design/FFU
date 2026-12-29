import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "./db";
import type { Currency, Locale } from "./db/types";
import { formatMoney, showCzk } from "./money";

/** Měna a kurz pro aktuálního návštěvníka. Volba je v cookie, výchozí hodnota podle jazyka. */
export const getMoney = cache(async (locale: Locale) => {
  const saved = (await cookies()).get("currency")?.value;
  const rate = (await db.rate())?.eurCzk;
  const wanted: Currency = saved === "CZK" || saved === "EUR" ? saved : locale === "cs" ? "CZK" : "EUR";
  // Bez kurzu nejde přepočítávat, takže web zůstane v korunách.
  const currency: Currency = rate ? wanted : "CZK";
  return {
    currency,
    show: (czkMinor: number) => showCzk(czkMinor, currency, locale, rate ?? 1),
    exact: (minor: number, c: Currency) => formatMoney(minor, c, locale),
  };
});
