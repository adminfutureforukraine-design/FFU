import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import type { ProductCard as Product } from "@/lib/db/types";
import { formatMoney, pickText } from "@/lib/money";

/** Karta produktu. Celá je odkaz (roztažený odkaz v nadpisu, stejně jako karta sbírky). */
export async function ProductCard({ product, heading: H = "h3" }: { product: Product; heading?: "h2" | "h3" }) {
  const locale = await getLocale();
  const t = await getTranslations("shop");
  const title = pickText(product.title, locale);
  const category = pickText(product.category, locale);
  return (
    <article className="lift reveal group relative flex cursor-pointer flex-col overflow-hidden rounded-card border border-line bg-white hover:border-field hover:shadow-panel has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue" data-testid="product">
      <div className="relative aspect-square overflow-hidden bg-soft">
        {product.image && <img src={product.image} alt="" loading="lazy" className="card-photo size-full object-cover" />}
        {!product.inStock && <span className="absolute top-3 left-3 rounded-md bg-white px-2.5 py-1 text-[13px] font-bold text-muted">{t("outOfStock")}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {category.text && <p className="text-[13px] font-semibold text-muted">{category.text}</p>}
        <H className="text-[17px] leading-snug" lang={title.fallback ? "cs" : undefined}>
          <Link href={{ pathname: "/obchod/[slug]", params: { slug: product.slug } }} className="outline-none after:absolute after:inset-0 after:content-['']">{title.text}</Link>
        </H>
        <p className="mt-auto pt-1.5 text-lg font-bold">{formatMoney(product.price, "CZK", locale)}</p>
      </div>
    </article>
  );
}
