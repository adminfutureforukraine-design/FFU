import type { Currency, Locale, Localized } from "./db/types";

const TAG: Record<Locale, string> = { cs: "cs-CZ", en: "en-GB", uk: "uk-UA" };

/** Nabídka částek v celých korunách a eurech. */
export const PRESETS: Record<Currency, number[]> = { CZK: [100, 300, 500, 1000], EUR: [5, 10, 20, 50] };
export const DEFAULT_AMOUNT: Record<Currency, number> = { CZK: 300, EUR: 10 };
export const LIMITS: Record<Currency, { min: number; max: number }> = {
  CZK: { min: 20, max: 500_000 },
  EUR: { min: 1, max: 20_000 },
};

export function formatMoney(minor: number, currency: Currency, locale: Locale) {
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat(TAG[locale], {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(minor / 100);
}

/** Částka vedená v Kč, ukázaná v měně návštěvníka a zaokrouhlená na celé. */
export function showCzk(czkMinor: number, currency: Currency, locale: Locale, eurCzk: number) {
  const value = currency === "EUR" ? czkMinor / eurCzk : czkMinor;
  return formatMoney(Math.round(value / 100) * 100, currency, locale);
}

/** "1 500,50" → 150050. Vrátí null, když to není částka v povoleném rozsahu. */
export function parseAmount(input: string, currency: Currency): number | null {
  const clean = input.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const minor = Math.round(Number(clean) * 100);
  const { min, max } = LIMITS[currency];
  return minor >= min * 100 && minor <= max * 100 ? minor : null;
}

/** Dolů, aby 99,9 % nevypadalo jako splněný cíl. */
export const percent = (raised: number, goal: number) => Math.floor((raised / goal) * 100);

export function pickText(text: Localized, locale: Locale) {
  const own = text[locale]?.trim();
  return { text: own || text.cs || "", fallback: !own && Boolean(text.cs) };
}

export function formatDate(day: string, locale: Locale) {
  return new Intl.DateTimeFormat(TAG[locale], { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}
