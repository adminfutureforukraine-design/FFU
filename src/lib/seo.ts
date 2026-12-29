import { getPathname, routing } from "@/i18n/routing";
import type { Locale } from "./db/types";
import { siteUrl } from "./env";

type Href = Parameters<typeof getPathname>[0]["href"];

export const absolute = (locale: Locale, href: Href) => siteUrl + getPathname({ locale, href });

export const languages = (href: Href) => ({
  ...Object.fromEntries(routing.locales.map((l) => [l, absolute(l, href)])),
  "x-default": absolute(routing.defaultLocale, href),
});

export const alternates = (locale: Locale, href: Href) => ({ canonical: absolute(locale, href), languages: languages(href) });
