"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useCart } from "@/lib/cart";

/** Ikona košíku v hlavičce s počtem kusů. */
export function CartButton() {
  const t = useTranslations("nav");
  const count = useCart().reduce((n, l) => n + l.qty, 0);
  return (
    <Link href="/kosik" aria-label={t("cartCount", { count })} className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-control hover:bg-soft">
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 7h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" />
      </svg>
      {count > 0 && (
        <span key={count} className="menu-open absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
