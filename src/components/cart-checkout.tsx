"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useMemo, useState } from "react";
import { startOrder, type OrderState } from "@/app/[locale]/actions";
import { Link } from "@/i18n/routing";
import { cart, useCart } from "@/lib/cart";
import type { ProductCard, Shipping } from "@/lib/db/types";
import { formatMoney, pickText } from "@/lib/money";

type Point = { id: string; name: string; address: string };
type Props = { products: ProductCard[]; prices: Record<Shipping, number>; packetaKey: string | null; demo: boolean };

declare global {
  interface Window {
    Packeta?: { Widget: { pick: (key: string, cb: (p: PacketaPoint | null) => void, opts: Record<string, string>) => void } };
  }
}
type PacketaPoint = { id: string | number; name: string; street?: string; city?: string; zip?: string; formatedAddress?: string };

/** Výběr výdejního místa: oficiální widget Zásilkovny, načte se až po kliknutí. */
function loadPacketa(): Promise<void> {
  if (window.Packeta) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://widget.packeta.com/v6/www/js/library.js";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => fail(new Error("packeta"));
    document.head.appendChild(s);
  });
}

export function CartCheckout({ products, prices, packetaKey, demo }: Props) {
  const t = useTranslations("shop");
  const locale = useLocale() as "cs" | "en" | "uk";
  const lines = useCart();
  const [state, action, pending] = useActionState<OrderState, FormData>(startOrder, {});
  const [shipping, setShipping] = useState<Shipping>(packetaKey || demo ? "point" : "home");
  const [point, setPoint] = useState<Point | null>(null);
  const [pointError, setPointError] = useState(false);
  const money = (n: number) => formatMoney(n, "CZK", locale);

  const bySlug = useMemo(() => new Map(products.map((p) => [p.slug, p])), [products]);
  const rows = lines.map((l) => ({ ...l, product: bySlug.get(l.slug) })).filter((r) => r.product);
  // Produkty, které z e-shopu zmizely, z košíku tiše vypadnou.
  useEffect(() => {
    for (const l of lines) if (!bySlug.has(l.slug)) cart.remove(l.slug, l.size);
  }, [lines, bySlug]);

  const subtotal = rows.reduce((sum, r) => sum + r.product!.price * r.qty, 0);
  const shipCzk = prices[shipping] * 100;
  const total = subtotal + shipCzk;
  const unavailable = rows.some((r) => !r.product!.inStock);

  if (!rows.length) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-lg text-body">{t("cartEmpty")}</p>
        <Link href="/obchod" className="btn btn-primary">{t("continue")}</Link>
      </div>
    );
  }

  const pick = async () => {
    setPointError(false);
    if (demo && !packetaKey) {
      setPoint({ id: "1234", name: "Z-BOX Praha 8, Karlín (ukázka)", address: "Pernerova 293/11, 186 00 Praha" });
      return;
    }
    try {
      await loadPacketa();
      window.Packeta!.Widget.pick(packetaKey!, (p) => {
        if (!p) return;
        setPoint({ id: String(p.id), name: p.name, address: p.formatedAddress ?? [p.street, `${p.zip ?? ""} ${p.city ?? ""}`.trim()].filter(Boolean).join(", ") });
      }, { country: "cz", language: locale === "uk" ? "uk" : locale, view: "modal" });
    } catch {
      setPointError(true);
    }
  };

  const errorText = state.error ? (state.error === "point" ? t("pointMissing") : t(`err.${state.error}`)) : null;
  const group = "flex flex-col gap-1.5";
  const label = "text-sm font-bold";

  return (
    <form action={action} className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="items" value={JSON.stringify(rows.map(({ slug, size, qty }) => ({ slug, size, qty })))} />

      <section aria-labelledby="kosik" className="flex flex-col gap-4">
        <h2 id="kosik" className="sr-only">{t("cart")}</h2>
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-white">
          {rows.map((r) => {
            const p = r.product!;
            const title = pickText(p.title, locale).text;
            return (
              <li key={`${r.slug}-${r.size}`} className="menu-open flex gap-3 p-3 sm:gap-4 sm:p-4">
                <Link href={{ pathname: "/obchod/[slug]", params: { slug: p.slug } }} className="size-20 shrink-0 overflow-hidden rounded-control bg-soft sm:size-24">
                  {p.image && <img src={p.image} alt="" className="size-full object-cover" />}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link href={{ pathname: "/obchod/[slug]", params: { slug: p.slug } }} className="font-bold leading-snug hover:underline">{title}</Link>
                  {r.size && <span className="text-sm text-muted">{t("size")}: <span className="uppercase">{r.size}</span></span>}
                  {!p.inStock && <span className="text-sm font-bold text-danger">{t("outOfStock")}</span>}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center rounded-control border border-line" role="group" aria-label={`${t("qty")}: ${title}`}>
                      <button type="button" className="grid size-10 place-items-center text-lg font-bold disabled:opacity-40" disabled={r.qty <= 1} aria-label="−1"
                        onClick={() => cart.set(r.slug, r.size, r.qty - 1)}>−</button>
                      <span className="min-w-8 text-center font-bold tabular-nums" aria-live="polite">{r.qty}</span>
                      <button type="button" className="grid size-10 place-items-center text-lg font-bold disabled:opacity-40" disabled={r.qty >= 20} aria-label="+1"
                        onClick={() => cart.set(r.slug, r.size, r.qty + 1)}>+</button>
                    </div>
                    <strong className="tabular-nums">{money(p.price * r.qty)}</strong>
                  </div>
                </div>
                <button type="button" onClick={() => cart.remove(r.slug, r.size)} aria-label={t("remove", { title })}
                  className="-mt-1 -mr-1 grid size-10 shrink-0 place-items-center self-start rounded-control text-muted hover:bg-soft hover:text-ink">
                  <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4l10 10M14 4L4 14" /></svg>
                </button>
              </li>
            );
          })}
        </ul>
        <Link href="/obchod" className="link-strong self-start">← {t("continue")}</Link>
      </section>

      <section aria-labelledby="pokladna" className="panel flex flex-col gap-5 p-[18px] sm:p-7 lg:sticky lg:top-6">
        <h2 id="pokladna" className="text-2xl">{t("checkout")}</h2>

        <fieldset className="flex flex-col gap-2">
          <legend className={`${label} mb-2`}>{t("method")}</legend>
          {(["point", "home"] as const).filter((m) => m === "home" || packetaKey || demo).map((m) => (
            <label key={m} className="amount min-h-14 justify-between gap-3 px-4 text-left">
              <span className="flex items-center gap-3">
                <input type="radio" name="shipping" value={m} checked={shipping === m} onChange={() => setShipping(m)} className="size-5 accent-blue" />
                {t(m)}
              </span>
              <span className="shrink-0 tabular-nums">{money(prices[m] * 100)}</span>
            </label>
          ))}
        </fieldset>

        {shipping === "point" ? (
          <div className="menu-open flex flex-col gap-2 rounded-control bg-soft p-4">
            <input type="hidden" name="pointId" value={point?.id ?? ""} />
            <input type="hidden" name="pointName" value={point?.name ?? ""} />
            <input type="hidden" name="pointAddress" value={point?.address ?? ""} />
            {point && <p className="text-[15px]"><strong>{point.name}</strong><br /><span className="text-body">{point.address}</span></p>}
            <button type="button" onClick={pick} className="btn btn-outline self-start">{point ? t("changePoint") : t("pickPoint")}</button>
            {pointError && <p role="alert" className="text-sm font-bold text-danger">{t("pointUnavailable")}</p>}
            {state.error === "point" && !point && <p role="alert" className="text-sm font-bold text-danger">{t("pointMissing")}</p>}
          </div>
        ) : (
          <div className="menu-open grid gap-4 sm:grid-cols-[1fr_8rem]">
            <div className={`${group} sm:col-span-2`}>
              <label htmlFor="street" className={label}>{t("street")}</label>
              <input id="street" name="street" required autoComplete="street-address" maxLength={150} className="field" aria-invalid={state.field === "street" || undefined} />
            </div>
            <div className={group}>
              <label htmlFor="city" className={label}>{t("city")}</label>
              <input id="city" name="city" required autoComplete="address-level2" maxLength={100} className="field" aria-invalid={state.field === "city" || undefined} />
            </div>
            <div className={group}>
              <label htmlFor="zip" className={label}>{t("zip")}</label>
              <input id="zip" name="zip" required inputMode="numeric" autoComplete="postal-code" maxLength={6} pattern="\d{3} ?\d{2}" className="field" aria-invalid={state.field === "zip" || undefined} />
            </div>
          </div>
        )}

        <div className={group}>
          <label htmlFor="name" className={label}>{t("name")}</label>
          <input id="name" name="name" required minLength={3} maxLength={100} autoComplete="name" className="field" aria-invalid={state.field === "name" || undefined} />
        </div>
        <div className={group}>
          <label htmlFor="email" className={label}>{t("email")}</label>
          <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className="field" aria-describedby="email-hint" aria-invalid={state.field === "email" || undefined} />
          <span id="email-hint" className="text-[13px] text-muted">{t("emailHint")}</span>
        </div>
        <div className={group}>
          <label htmlFor="phone" className={label}>{t("phone")}</label>
          <input id="phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" maxLength={20} pattern="\+?[\d ]{9,20}" className="field" aria-describedby="phone-hint" aria-invalid={state.field === "phone" || undefined} />
          <span id="phone-hint" className="text-[13px] text-muted">{t("phoneHint")}</span>
        </div>
        <div className={group}>
          <label htmlFor="note" className={label}>{t("note")} <span className="font-normal text-muted">({t("optional")})</span></label>
          <textarea id="note" name="note" rows={2} maxLength={500} className="field py-3" />
        </div>

        <div className="flex flex-col gap-1 text-[15px]">
          <label className="check">
            <input type="checkbox" name="terms" required /><Tick />
            <span>{t.rich("terms", { link: (c) => <Link href="/obchodni-podminky" target="_blank" className="link relative z-10">{c}</Link> })}</span>
          </label>
          <label className="check"><input type="checkbox" name="consent" /><Tick /><span>{t("consent")}</span></label>
        </div>

        <dl className="flex flex-col gap-2 border-t border-line pt-4 text-[15px] [&>div]:flex [&>div]:justify-between [&_dd]:tabular-nums">
          <div><dt>{t("subtotal")}</dt><dd>{money(subtotal)}</dd></div>
          <div><dt>{t("shipping")}</dt><dd>{money(shipCzk)}</dd></div>
          <div className="text-lg font-bold"><dt>{t("total")}</dt><dd>{money(total)}</dd></div>
        </dl>

        {errorText && state.error !== "point" && <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm font-bold text-danger">{errorText}</p>}
        <button type="submit" disabled={pending || unavailable} className="btn btn-primary min-h-14 text-[17px]">
          {pending ? t("paying") : t("pay", { amount: money(total) })}
        </button>
        <p className="text-[13px] text-muted">{demo ? t("testPay") : t("secure")} {t("delivery")}</p>
      </section>
    </form>
  );
}

function Tick() {
  return (
    <span className="check-box" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" /></svg>
    </span>
  );
}
