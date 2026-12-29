import { createNavigation } from "next-intl/navigation";
import { defineRouting } from "next-intl/routing";
import { LOCALES } from "@/lib/db/types";

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: "cs",
  localePrefix: "always",
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
  pathnames: {
    "/": "/",
    "/sbirky": { cs: "/sbirky", en: "/campaigns", uk: "/zbory" },
    "/sbirky/[slug]": { cs: "/sbirky/[slug]", en: "/campaigns/[slug]", uk: "/zbory/[slug]" },
    "/prispet": { cs: "/prispet", en: "/donate", uk: "/pidtrymaty" },
    "/dekujeme": { cs: "/dekujeme", en: "/thank-you", uk: "/dyakuyemo" },
    "/uspechy": { cs: "/co-se-podarilo", en: "/achievements", uk: "/uspikhy" },
    "/platba-test": "/platba-test",
    "/ochrana-udaju": { cs: "/ochrana-udaju", en: "/privacy", uk: "/konfidentsiinist" },
    "/obchod": { cs: "/obchod", en: "/shop", uk: "/mahazyn" },
    "/obchod/[slug]": { cs: "/obchod/[slug]", en: "/shop/[slug]", uk: "/mahazyn/[slug]" },
    "/kosik": { cs: "/kosik", en: "/cart", uk: "/koshyk" },
    "/objednavka": { cs: "/objednavka", en: "/order", uk: "/zamovlennia" },
    "/obchodni-podminky": { cs: "/obchodni-podminky", en: "/terms", uk: "/umovy" },
  },
});

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
