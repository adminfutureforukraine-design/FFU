import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductCard } from "@/components/product";
import { Gallery, ProductBuy } from "@/components/product-buy";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { cleanHtml } from "@/lib/html";
import { formatMoney, pickText } from "@/lib/money";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
const load = cache((slug: string) => db.product(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const product = await load(slug);
  if (!product) return {};
  const title = pickText(product.title, locale).text;
  const description = pickText(product.summary, locale).text;
  return {
    title, description,
    openGraph: { title, description, images: product.images[0] ? [product.images[0]] : undefined },
    alternates: alternates(locale, { pathname: "/obchod/[slug]", params: { slug } }),
  };
}

export default async function Product({ params }: Props) {
  const { slug } = await params;
  const locale = await getLocale();
  const product = await load(slug);
  if (!product) notFound();
  const t = await getTranslations();
  const s = await getTranslations("shop");
  const title = pickText(product.title, locale);
  const summary = pickText(product.summary, locale);
  const description = pickText(product.description, locale);
  const lang = (fallback: boolean) => (fallback ? "cs" : undefined);
  const more = (await db.products()).filter((p) => p.slug !== slug && p.inStock).slice(0, 4);

  return (
    <div className="wrap flex flex-col gap-4 pt-4 pb-10 sm:pb-16">
      <nav aria-label={t("nav.breadcrumb")} className="text-sm text-muted">
        <Link href="/" className="link">{t("nav.home")}</Link> / <Link href="/obchod" className="link">{s("title")}</Link> / <span lang={lang(title.fallback)}>{title.text}</span>
      </nav>

      <div className="grid items-start gap-7 md:grid-cols-2 lg:gap-12">
        <div className="enter-photo md:sticky md:top-6"><Gallery images={product.images} title={title.text} /></div>
        <div className="enter flex flex-col gap-4">
          {pickText(product.category, locale).text && <p className="eyebrow">{pickText(product.category, locale).text}</p>}
          <h1 className="text-[28px] sm:text-4xl" lang={lang(title.fallback)}>{title.text}</h1>
          <p className="text-3xl font-bold tracking-tight">{formatMoney(product.price, "CZK", locale)}</p>
          {summary.text && <p className="leading-relaxed text-body" lang={lang(summary.fallback)}>{summary.text}</p>}
          <div className="panel p-[18px] sm:p-6"><ProductBuy slug={product.slug} sizes={product.sizes} inStock={product.inStock} /></div>
          <ul className="flex flex-col gap-2 text-sm text-body">
            <li className="flex gap-2"><span aria-hidden="true" className="text-success">✓</span>{s("profit")}</li>
            <li className="flex gap-2"><span aria-hidden="true" className="text-success">✓</span>{s("delivery")}</li>
          </ul>
        </div>
      </div>

      {description.text && (
        <section className="mt-6 max-w-[760px] border-t border-line pt-8">
          <h2 className="mb-4 text-[26px]">{s("description")}</h2>
          <div className="prose-text" lang={lang(description.fallback)} dangerouslySetInnerHTML={{ __html: cleanHtml(description.text) }} />
        </section>
      )}

      {more.length > 0 && (
        <section className="mt-6 flex flex-col gap-6 border-t border-line pt-9">
          <h2 className="text-[27px] sm:text-[38px]">{s("homeTitle")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">{more.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}
