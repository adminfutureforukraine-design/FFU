import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ProjectCard } from "@/components/project";
import { Link } from "@/i18n/routing";
import { db } from "@/lib/db";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("campaigns");
  return { title: t("title"), description: t("lead"), alternates: alternates(await getLocale(), "/sbirky") };
}

export default async function Campaigns({ searchParams }: { searchParams: Promise<{ stav?: string }> }) {
  const { stav } = await searchParams;
  const t = await getTranslations("campaigns");
  const projects = await db.projects();
  const active = projects.filter((p) => p.status === "active");
  const completed = projects.filter((p) => p.status === "completed");
  const filters = [
    { key: undefined, label: t("active"), list: active },
    { key: "dokoncene", label: t("completed"), list: completed },
    { key: "vse", label: t("all"), list: projects },
  ];
  const current = filters.find((f) => f.key === stav) ?? filters[0];
  return (
    <div className="wrap flex flex-col gap-7 py-8 sm:pt-10 sm:pb-16">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl sm:text-[56px]">{t("title")}</h1>
        <p className="max-w-[680px] text-base sm:text-lg leading-normal text-body">{t("lead")}</p>
      </div>
      <nav aria-label={t("filter")} className="-mx-[18px] flex gap-2 overflow-x-auto px-[18px] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {filters.map((f) => (
          <Link key={f.label} href={{ pathname: "/sbirky", query: f.key ? { stav: f.key } : {} }} aria-current={f === current ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full whitespace-nowrap border px-4 text-sm font-bold transition-colors sm:px-5 ${f === current ? "border-ink bg-ink text-white" : "border-line hover:bg-soft"}`}>
            {f.label} ({f.list.length})
          </Link>
        ))}
      </nav>
      {current.list.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {current.list.map((p) => <ProjectCard key={p.id} project={p} heading="h2" />)}
        </div>
      ) : (
        <p className="text-body">{t("empty")}</p>
      )}
      <section id="firmy" className="flex flex-wrap items-center justify-between gap-6 rounded-card bg-soft p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <h2 className="text-[22px]">{t("companyTitle")}</h2>
          <p className="text-[15px] text-body">{t("companyText")}</p>
        </div>
        <a href="#kontakt" className="btn btn-outline">{t("companyCta")}</a>
      </section>
    </div>
  );
}
