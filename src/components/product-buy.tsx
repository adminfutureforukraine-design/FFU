"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/routing";
import { cart } from "@/lib/cart";
import type { ProductSize } from "@/lib/db/types";

/** Výběr velikosti a přidání do košíku na detailu produktu. */
export function ProductBuy({ slug, sizes, inStock }: { slug: string; sizes: ProductSize[]; inStock: boolean }) {
  const t = useTranslations("shop");
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [state, setState] = useState<"idle" | "added" | "noSize">("idle");
  const needsSize = sizes.length > 0;

  if (!inStock) return <p className="rounded-control bg-soft p-4 font-bold text-muted">{t("outOfStock")}</p>;

  return (
    <div className="flex flex-col gap-4">
      {needsSize && (
        <fieldset>
          <legend className="mb-2.5 text-sm font-bold">{t("size")}</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <label key={s.size} className={`amount min-w-14 px-3 uppercase ${s.inStock ? "" : "cursor-not-allowed border-dashed bg-soft text-muted hover:border-line hover:bg-soft"}`}>
                <input type="radio" name="size" className="sr-only" disabled={!s.inStock} checked={size === s.size}
                  onChange={() => { setSize(s.size); setState("idle"); }} />
                {s.size}
                {!s.inStock && <span className="sr-only"> – {t("outOfStock")}</span>}
              </label>
            ))}
          </div>
          {state === "noSize" && <p role="alert" className="mt-2 text-sm font-bold text-danger">{t("pickSize")}</p>}
        </fieldset>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          {t("qty")}
          <select className="field w-24" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-primary min-h-12 grow text-[17px]"
          onClick={() => {
            if (needsSize && !size) return setState("noSize");
            cart.add(slug, needsSize ? size : null, qty);
            setState("added");
          }}
        >
          {t("add")}
        </button>
      </div>
      <p role="status" aria-live="polite" className="min-h-6">
        {state === "added" && (
          <span className="menu-open flex flex-wrap items-center gap-x-3 gap-y-1 font-bold text-success">
            ✓ {t("added")} <Link href="/kosik" className="link-strong">{t("toCart")} →</Link>
          </span>
        )}
      </p>
    </div>
  );
}

/** Fotky produktu: velká fotka a náhledy pod ní. */
export function Gallery({ images, title }: { images: string[]; title: string }) {
  const t = useTranslations("shop");
  const [i, setI] = useState(0);
  if (!images.length) return <div className="aspect-square rounded-card bg-soft" />;
  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-card border border-line bg-soft">
        <img key={images[i]} src={images[i]} alt={title} className="menu-open size-full object-cover" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {images.map((src, n) => (
            <button key={src} type="button" onClick={() => setI(n)} aria-label={t("photo", { n: n + 1, count: images.length })} aria-pressed={n === i}
              className={`size-18 shrink-0 overflow-hidden rounded-control border-2 transition-colors ${n === i ? "border-blue" : "border-transparent hover:border-line"}`}>
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
