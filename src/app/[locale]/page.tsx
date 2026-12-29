import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AchievementCard } from "@/components/achievement";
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

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations("home");
  const nav = await getTranslations("nav");
  const site = await getTranslations("site");
  const a = await getTranslations("achievements");
  const [projects, stats, { show }, achievements, fund] = await Promise.all([db.projects(), db.stats(), getMoney(locale), db.achievements(3), getFund()]);
  const about = fund.about.cs ? pickText(fund.about, locale) : { text: t("aboutText"), fallback: false };
  const active = projects.filter((p) => p.status === "active").slice(0, 3);
  const done = projects.filter((p) => p.status === "completed").slice(0, 3);
  const numbers = [
    [show(stats.raised), t("raised")],
    [stats.donors.toLocaleString(locale), t("donors", { count: stats.donors })],
    [stats.completed, t("completed", { count: stats.completed })],
  ];
  return (
    <>
      <section className="wrap grid items-center gap-7 py-8 md:grid-cols-[1fr_1.08fr] md:gap-[52px] md:py-14">
        <div className="flex flex-col gap-5">
          <p className="eyebrow">{site("kind")}</p>
          <h1 className="text-[35px] sm:text-5xl md:text-4xl lg:text-5xl xl:text-[54px]">{t("title")}</h1>
          <p className="max-w-[530px] leading-relaxed text-body sm:text-lg">{t("lead")}</p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/sbirky" className="btn btn-primary grow px-4 sm:grow-0 sm:px-6">{t("choose")}</Link>
            <a href="#vysledky" className="btn btn-outline grow px-4 sm:grow-0 sm:px-6">{t("done")}</a>
          </div>
        </div>
        <div className="relative isolate pr-2 pb-2 sm:pr-3 sm:pb-3">
          <span aria-hidden="true" className="absolute right-0 bottom-0 -z-10 h-1/2 w-[45%] rounded-br-card bg-accent" />
          <Photo src={isDemo ? "/demo/hero.webp" : null} label={t("photo")} className="aspect-3/2 rounded-card rounded-br-[4px] md:aspect-4/3" />
        </div>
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
          <Link href="/sbirky" className="link-strong">{t("all")}</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
      </section>

      {(achievements.length > 0 || done.length > 0) && (
        <section id="vysledky" className="bg-soft">
          <div className="wrap flex flex-col gap-6 py-10 sm:gap-7 sm:py-16">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="text-[27px] sm:text-[38px]">{t("results")}</h2>
              <Link href="/uspechy" className="link-strong">{a("all")}</Link>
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
          </div>
        </section>
      )}

      <section id="o-fondu" className="wrap grid items-center gap-6 py-10 sm:py-16 md:grid-cols-[.8fr_1fr] md:gap-14">
        <Photo src={null} label={t("founderPhoto")} className="aspect-3/2 rounded-card" />
        <div className="flex flex-col gap-4">
          <p className="eyebrow">{nav("about")}</p>
          <h2 className="text-[27px] sm:text-[38px]">{t("aboutTitle")}</h2>
          <p className="max-w-prose leading-relaxed whitespace-pre-line text-body" lang={about.fallback ? "cs" : undefined}>{about.text}</p>
          <p className="text-sm text-muted">{t("aboutLegal")}</p>
        </div>
      </section>
    </>
  );
}
