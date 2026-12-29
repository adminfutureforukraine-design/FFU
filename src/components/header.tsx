import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import type { Currency } from "@/lib/db/types";
import { isDemo } from "@/lib/env";
import { CartButton } from "./cart-button";
import { Menu } from "./menu";
import { Switchers } from "./switchers";

export async function Header({ currency }: { currency: Currency }) {
  const t = await getTranslations();
  return (
    <header className="border-b border-line">
      <a href="#obsah" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-white focus:p-3">
        {t("nav.skip")}
      </a>
      {isDemo && <p className="bg-test px-4 py-1.5 text-center text-xs font-bold text-[#5a4520]">{t("site.testBanner")}</p>}
      <div className="bg-soft">
        <div className="wrap flex flex-wrap items-center justify-end gap-x-4 gap-y-1 py-1.5 text-[13px]">
          <Switchers currency={currency} />
        </div>
      </div>
      <div className="relative">
        <div className="wrap flex min-h-[68px] items-center gap-3 md:min-h-[82px] md:gap-8">
          <Link href="/" className="mr-auto shrink-0 md:mr-0">
            <img src="/logo.png" alt="Future for Ukraine" width={472} height={185} className="h-[47px] w-auto md:h-[55px]" />
          </Link>
          <Menu />
          <CartButton />
          <Link href="/prispet" className="btn btn-primary min-h-11 px-4 text-sm md:ml-auto md:min-h-12 md:min-w-[120px] md:text-base">{t("nav.donate")}</Link>
        </div>
      </div>
    </header>
  );
}
