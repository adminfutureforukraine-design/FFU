import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ProductCard } from "@/components/product";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { pickText } from "@/lib/money";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shop");
  return { title: t("title"), description: t("lead"), alternates: alternates(await getLocale(), "/obchod") };
}

export default async function Shop({ searchParams }: { searchParams: Promise<{ kategorie?: string }> }) {
  const locale = await getLocale();
  const t = await getTranslations("shop");
  const all = await db.products();
  // Filtr podle kategorie: klíčem je český název (stejný ve všech jazycích), zobrazuje se přeložený.
  const categories = [...new Map(all.filter((p) => p.category.cs).map((p) => [p.category.cs!, pickText(p.category, locale).text])).entries()];
  const { kategorie } = await searchParams;
  const current = categories.some(([key]) => key === kategorie) ? kategorie : undefined;
  const list = current ? all.filter((p) => p.category.cs === current) : all;
  const chip = "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-bold whitespace-nowrap transition-colors sm:px-5";

  return (
    <div className="wrap flex flex-col gap-7 py-8 sm:pt-10 sm:pb-16">
      <div className="enter flex flex-col gap-3">
        <h1 className="text-4xl sm:text-[56px]">{t("title")}</h1>
        <p className="max-w-[680px] text-base leading-normal text-body sm:text-lg">{t("lead")}</p>
      </div>
      {categories.length > 1 && (
        <nav aria-label={t("title")} className="-mx-[18px] flex gap-2 overflow-x-auto px-[18px] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href="/obchod" aria-current={!current ? "page" : undefined} className={`${chip} ${!current ? "border-ink bg-ink text-white" : "border-line hover:bg-soft"}`}>
            {t("all")} ({all.length})
          </Link>
          {categories.map(([key, label]) => (
            <Link key={key} href={{ pathname: "/obchod", query: { kategorie: key } }} aria-current={key === current ? "page" : undefined}
              className={`${chip} ${key === current ? "border-ink bg-ink text-white" : "border-line hover:bg-soft"}`}>
              {label} ({all.filter((p) => p.category.cs === key).length})
            </Link>
          ))}
        </nav>
      )}
      {list.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => <ProductCard key={p.id} product={p} heading="h2" />)}
        </div>
      ) : (
        <p className="text-body">{t("empty")}</p>
      )}
    </div>
  );
}
