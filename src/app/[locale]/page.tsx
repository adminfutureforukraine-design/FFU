import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AchievementCard } from "@/components/achievement";
import { ProductCard } from "@/components/product";
import { ShopCarousel } from "@/components/shop-carousel";
import { pickRandom } from "@/lib/random";
import { Photo, ProjectCard } from "@/components/project";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { getFund } from "@/lib/fund";
import { pickText } from "@/lib/money";
import { alternates } from "@/lib/seo";
import { getMoney } from "@/lib/visitor";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternates(await getLocale(), "/") };
}

const FAQ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations("home");
  const nav = await getTranslations("nav");
  const site = await getTranslations("site");
  const a = await getTranslations("achievements");
  const [projects, stats, { show }, achievements, fund, products] = await Promise.all([db.projects(), db.stats(), getMoney(locale), db.achievements(3), getFund(), db.products()]);
  // Pět náhodně vybraných produktů skladem, při každém načtení jiné pořadí.
  const shopItems = pickRandom(products.filter((p) => p.inStock), 5);
  const shop = await getTranslations("shop");
  const about = fund.about.cs ? pickText(fund.about, locale) : { text: t("aboutText"), fallback: false };
  const active = projects.filter((p) => p.status === "active").slice(0, 3);
  const done = projects.filter((p) => p.status === "completed").slice(0, 3);
  const heroPhoto = fund.heroImage || (isDemo ? "/demo/hero.webp" : "");
  const founderPhoto = fund.founderImage || null;
  const showFounder = Boolean(founderPhoto) || isDemo;
  const faq = await getTranslations("homeFaq");
  const donio = await getTranslations("donio");
  const numbers = [
    [show(stats.raised), t("raised")],
    [stats.donors.toLocaleString(locale), t("donors", { count: stats.donors })],
    [stats.completed, t("completed", { count: stats.completed })],
  ];
  return (
    <>
      <section className={`wrap grid items-center gap-7 py-8 md:gap-[52px] md:py-14 ${heroPhoto ? "md:grid-cols-[1fr_1.08fr]" : ""}`}>
        <div className="enter flex flex-col gap-5">
          <p className="eyebrow">{site("kind")}</p>
          <h1 className="text-[35px] sm:text-5xl md:text-4xl lg:text-5xl xl:text-[54px]">{t("title")}</h1>
          <p className="max-w-[530px] leading-relaxed text-body sm:text-lg">{t("lead")}</p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/sbirky" className="btn btn-primary grow px-4 sm:grow-0 sm:px-6">{t("choose")}</Link>
            <a href="#vysledky" className="btn btn-outline grow px-4 sm:grow-0 sm:px-6">{t("done")}</a>
          </div>
        </div>
        {/* Bez nahrané fotky (Administrace → Údaje fondu) je úvod jen text, žádná šedá plocha. */}
        {heroPhoto && (
          <div className="enter-photo relative isolate pr-2 pb-2 sm:pr-3 sm:pb-3">
            <span aria-hidden="true" className="absolute right-0 bottom-0 -z-10 h-1/2 w-[45%] rounded-br-card bg-accent" />
            <Photo src={heroPhoto} label={t("photo")} className="aspect-3/2 rounded-card rounded-br-[4px] md:aspect-4/3" />
          </div>
        )}
      </section>

      <section aria-label={t("summary")} className="bg-ink text-white">
        <dl className="wrap grid grid-cols-[1.5fr_.75fr_1fr] py-5 sm:grid-cols-3 sm:py-7">
          {numbers.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end border-white/20 px-2.5 not-first:border-l first:pl-0 sm:px-9">
              <dt className="text-xs text-[#e2edf0] sm:text-sm">{label}</dt>
              <dd className="text-xl font-bold tracking-tight whitespace-nowrap sm:text-[34px]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap flex flex-col gap-6 py-10 sm:gap-7 sm:py-16">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[27px] sm:text-[38px]">{t("active")}</h2>
          <Link href="/sbirky" className="link-strong hidden sm:inline">{t("all")}</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
        <Link href="/sbirky" className="btn btn-outline sm:hidden">{t("all")}</Link>
      </section>

      {(achievements.length > 0 || done.length > 0) && (
        <section id="vysledky" className="bg-soft">
          <div className="wrap flex flex-col gap-6 py-10 sm:gap-7 sm:py-16">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="text-[27px] sm:text-[38px]">{t("results")}</h2>
              <Link href="/uspechy" className="link-strong hidden sm:inline">{a("all")}</Link>
            </div>
            {achievements.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {achievements.map((item) => <AchievementCard key={item.id} item={item} />)}
              </div>
            )}
            {done.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {done.map((p) => <ProjectCard key={p.id} project={p} />)}
                {done.length < 3 && (
                  <div className={`flex flex-col items-start justify-center gap-4 lg:px-9 ${done.length === 1 ? "lg:col-span-2" : ""}`}>
                    <h3 className="text-2xl sm:text-3xl">{t("impactTitle")}</h3>
                    <p className="max-w-prose text-body">{t("impactText")}</p>
                    <Link href={{ pathname: "/sbirky", query: { stav: "dokoncene" } }} className="btn btn-outline">{t("impactCta")}</Link>
                  </div>
                )}
              </div>
            )}
            <Link href="/uspechy" className="btn btn-outline bg-transparent sm:hidden">{a("all")}</Link>
          </div>
        </section>
      )}

      <section id="o-fondu" className={`wrap grid items-center gap-6 py-10 sm:py-16 md:gap-14 ${showFounder ? "md:grid-cols-[.8fr_1fr]" : ""}`}>
        {/* Dokud fond nenahraje fotku zakladatele, na ostrém webu se šedá plocha neukazuje. */}
        {showFounder && <Photo src={founderPhoto} label={t("founderPhoto")} className="aspect-16/9 rounded-card object-[50%_25%] sm:aspect-3/2" />}
        <div className="flex flex-col gap-4">
          <p className="eyebrow">{nav("about")}</p>
          <h2 className="text-[27px] sm:text-[38px]">{t("aboutTitle")}</h2>
          <p className="max-w-prose leading-relaxed whitespace-pre-line text-body" lang={about.fallback ? "cs" : undefined}>{about.text}</p>
          <p className="text-sm text-muted">{t("aboutLegal")}</p>
        </div>
      </section>

      {fund.donio && (
        <section aria-labelledby="donio" className="bg-soft">
          <div className="wrap flex flex-col gap-6 py-10 sm:py-16">
            <div className="reveal flex flex-col gap-3">
              <h2 id="donio" className="text-[27px] sm:text-[38px]">{donio("title")}</h2>
              <p className="max-w-prose leading-relaxed text-body">{donio("text")}</p>
            </div>
            {/* Widget mění výšku podle šířky (změřeno: 814 px při 354 px, 630 px při 592 px, 418 px od 1060 px).
                Jen breakpointy v px: sm: je v rem a Tailwind by ho seřadil až za ně, takže by přebil širokou verzi.
                Výška má malou rezervu, aby nebylo potřeba rolovat uvnitř rámu. */}
            <iframe
              src={fund.donio}
              title={donio("frame")}
              loading="lazy"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
              referrerPolicy="strict-origin-when-cross-origin"
              className="reveal block h-[870px] w-full overflow-hidden rounded-card border border-line bg-white min-[400px]:h-[830px] min-[456px]:h-[720px] min-[486px]:h-[690px] min-[556px]:h-[665px] min-[708px]:h-[645px] min-[1108px]:h-[450px]"
            />
          </div>
        </section>
      )}

      {shopItems.length > 0 && (
        <section aria-labelledby="eshop" className="border-y border-line">
          <div className="wrap flex flex-col gap-6 py-10 sm:py-14">
            <div className="reveal flex max-w-2xl flex-col gap-2">
              <p className="eyebrow">{shop("title")}</p>
              <h2 id="eshop" className="text-[27px] sm:text-[38px]">{shop("stripTitle")}</h2>
              <p className="leading-relaxed text-body">{shop("stripText")}</p>
            </div>
            {shopItems.length > 3 ? (
              <ShopCarousel products={shopItems} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">{shopItems.map((p) => <ProductCard key={p.id} product={p} />)}</div>
                <Link href="/obchod" className="btn btn-primary self-start">{shop("goShop")} →</Link>
              </>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="caste-dotazy" className="wrap flex flex-col gap-6 py-10 sm:py-16">
        <h2 id="caste-dotazy" className="text-[27px] sm:text-[38px]">{faq("title")}</h2>
        <div className="grid items-start gap-3 md:grid-cols-2">
          {FAQ.map((n) => (
            <details key={n} className="reveal group rounded-control border border-line bg-white open:border-field">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
                {faq(`q${n}`)}
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-soft text-lg leading-none transition-transform duration-300 group-open:rotate-45">+</span>
              </summary>
              <p className="px-4 pb-4 text-[15px] leading-relaxed text-body">{faq(`a${n}`)}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
