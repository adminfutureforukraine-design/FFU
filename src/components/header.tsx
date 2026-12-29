import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import type { Currency } from "@/lib/db/types";
import { isDemo } from "@/lib/env";
import { Switchers } from "./switchers";

export async function Header({ currency }: { currency: Currency }) {
  const t = await getTranslations();
  return (
    <header className="border-b border-line">
      <a href="#obsah" className="sr-only focus:not-sr-only focus:absolute focus:bg-white focus:p-3">
        {t("nav.skip")}
      </a>
      {isDemo && <p className="bg-test px-4 py-2 text-center text-sm font-medium">{t("site.testBanner")}</p>}
      <div className="bg-soft">
        <div className="wrap flex flex-wrap items-center justify-end gap-x-6 gap-y-1 py-1.5 text-[13px]">
          <Switchers currency={currency} />
        </div>
      </div>
      <div className="wrap flex flex-wrap items-center gap-x-8 gap-y-3 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          {t("site.name")}
        </Link>
        <nav aria-label={t("nav.main")} className="order-last flex w-full flex-wrap gap-x-5 text-[15px] sm:order-none sm:w-auto sm:flex-1 sm:gap-x-6 [&>a]:py-2">
          <Link href="/sbirky" className="font-semibold">{t("nav.campaigns")}</Link>
          <Link href={{ pathname: "/", hash: "vysledky" }}>{t("nav.results")}</Link>
          <Link href={{ pathname: "/", hash: "o-fondu" }}>{t("nav.about")}</Link>
          <a href="#kontakt">{t("nav.contact")}</a>
        </nav>
        <Link href="/prispet" className="btn btn-primary ml-auto min-h-11 px-6">{t("nav.donate")}</Link>
      </div>
    </header>
  );
}
