"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, usePathname } from "@/i18n/routing";

/** Hlavní menu. Na mobilu je schované pod tlačítkem. */
export function Menu() {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const campaigns = path.startsWith("/sbirky");
  const results = path === "/uspechy";
  const shop = path.startsWith("/obchod");
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls="menu" aria-label={t("menu")} onClick={() => setOpen(!open)}
        className="order-last -mr-2 inline-flex size-11 items-center justify-center rounded-control hover:bg-soft md:hidden">
        <svg aria-hidden="true" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
        </svg>
      </button>
      <nav id="menu" aria-label={t("main")} onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className={`pill-nav ${open ? "menu-open grid" : "hidden"} absolute inset-x-0 top-full z-10 border-t border-line bg-white px-[18px] pb-3 font-bold shadow-panel sm:px-6 md:static md:flex md:flex-1 md:gap-1 md:border-0 md:p-0 md:text-[15px] md:shadow-none [&>a]:border-b [&>a]:border-line [&>a]:py-3 [&>a]:underline-offset-4 [&>a]:hover:underline [&>a]:last:border-0 md:[&>a]:border-0 md:[&>a]:px-3.5 md:[&>a]:py-2 md:[&>a]:hover:no-underline`}>
        <Link href="/sbirky" aria-current={campaigns ? "page" : undefined} className={campaigns ? "text-blue" : ""}>{t("campaigns")}</Link>
        <Link href="/uspechy" aria-current={results ? "page" : undefined} className={results ? "text-blue" : ""}>{t("results")}</Link>
        <Link href="/obchod" aria-current={shop ? "page" : undefined} className={shop ? "text-blue" : ""}>{t("shop")}</Link>
        <Link href={{ pathname: "/", hash: "o-fondu" }}>{t("about")}</Link>
        <a href="#kontakt">{t("contact")}</a>
      </nav>
    </>
  );
}
