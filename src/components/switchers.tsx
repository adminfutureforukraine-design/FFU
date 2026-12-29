"use client";

import { useLocale, useTranslations } from "next-intl";
import { useParams, useRouter as useNextRouter, useSearchParams } from "next/navigation";
import { Link, routing, usePathname } from "@/i18n/routing";
import type { Currency } from "@/lib/db/types";

const NAMES = { cs: "Čeština", en: "English", uk: "Українська" };
const item = "inline-flex min-h-10 min-w-10 items-center justify-center rounded-md border px-2.5 font-bold transition-colors";
const on = "border-line bg-white text-ink";
const off = "border-transparent text-muted hover:bg-track";

function saveCurrency(value: Currency) {
  document.cookie = `currency=${value}; path=/; max-age=31536000; samesite=lax`;
}

export function Switchers({ currency }: { currency: Currency }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<{ slug?: string }>();
  const query = Object.fromEntries(useSearchParams());
  const router = useNextRouter();
  // Na neznámé adrese (404) není kam přepnout, proto úvodní stránka.
  const known = pathname in routing.pathnames ? pathname : "/";
  const href = known === "/sbirky/[slug]" || known === "/obchod/[slug]" ? { pathname: known, params: { slug: params.slug ?? "" }, query } : { pathname: known, query };

  return (
    <>
      <div role="group" aria-label={t("language")} className="flex gap-1">
        {routing.locales.map((l) => (
          <Link key={l} href={href} locale={l} hrefLang={l} lang={l} aria-label={`${l.toUpperCase()}, ${NAMES[l]}`} aria-current={l === locale ? "true" : undefined} className={`${item} ${l === locale ? on : off}`}>
            {l.toUpperCase()}
          </Link>
        ))}
      </div>
      <div role="group" aria-label={t("currency")} className="flex gap-1">
        {(["CZK", "EUR"] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={c === currency}
            className={`${item} ${c === currency ? on : off}`}
            onClick={() => {
              saveCurrency(c);
              router.refresh();
            }}
          >
            {c === "CZK" ? "Kč" : "€"}
          </button>
        ))}
      </div>
    </>
  );
}
