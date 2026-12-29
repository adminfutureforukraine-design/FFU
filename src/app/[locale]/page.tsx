import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Photo, ProjectCard } from "@/components/project";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { alternates } from "@/lib/seo";
import { getMoney } from "@/lib/visitor";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternates(await getLocale(), "/") };
}

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations("home");
  const [projects, stats, { show }] = await Promise.all([db.projects(), db.stats(), getMoney(locale)]);
  const active = projects.filter((p) => p.status === "active").slice(0, 3);
  const done = projects.filter((p) => p.status === "completed").slice(0, 3);
  const numbers = [
    [show(stats.raised), t("raised")],
    [stats.donors.toLocaleString(locale), t("donors", { count: stats.donors })],
    [stats.completed, t("completed", { count: stats.completed })],
  ];
  return (
    <>
      <section className="wrap grid items-center gap-10 py-10 md:grid-cols-2 md:gap-12 md:py-16">
        <div className="flex flex-col gap-5">
          <h1 className="text-4xl sm:text-5xl">{t("title")}</h1>
          <p className="text-lg leading-normal text-body">{t("lead")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/sbirky" className="btn btn-primary">{t("choose")}</Link>
            <a href="#vysledky" className="btn btn-outline">{t("done")}</a>
          </div>
        </div>
        <Photo src={null} label={t("photo")} className="aspect-4/3" />
      </section>

      <section aria-label={t("summary")} className="bg-soft">
        <dl className="wrap grid gap-6 py-8 sm:grid-cols-3">
          {numbers.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="text-[28px] font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap flex flex-col gap-8 py-14">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-3xl">{t("active")}</h2>
          <Link href="/sbirky" className="link">{t("all")}</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
      </section>

      {done.length > 0 && (
        <section id="vysledky" className="bg-soft">
          <div className="wrap flex flex-col gap-8 py-14">
            <h2 className="text-3xl">{t("results")}</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 [&>article]:bg-white">
              {done.map((p) => <ProjectCard key={p.id} project={p} />)}
            </div>
          </div>
        </section>
      )}

      <section id="o-fondu" className="wrap grid items-center gap-10 py-14 md:grid-cols-[minmax(0,380px)_1fr] md:gap-12">
        <Photo src={null} label={t("founderPhoto")} className="aspect-square" />
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl">{t("aboutTitle")}</h2>
          <p className="max-w-prose leading-relaxed text-body">{t("aboutText")}</p>
          <p className="text-sm text-muted">{t("aboutLegal")}</p>
        </div>
      </section>
    </>
  );
}
