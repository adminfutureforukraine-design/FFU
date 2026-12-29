import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import type { ProjectCard as Project } from "@/lib/db/types";
import { percent, pickText } from "@/lib/money";
import { getMoney } from "@/lib/visitor";

export async function Progress({ project, thick }: { project: Pick<Project, "raised" | "goal" | "status">; thick?: boolean }) {
  const t = await getTranslations("campaign");
  const p = percent(project.raised, project.goal);
  return (
    <div role="progressbar" aria-label={t("progress", { percent: p })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(p, 100)}
      className={`${thick ? "h-3" : "h-[9px]"} overflow-hidden rounded-full bg-track`}>
      <div className={`h-full rounded-full ${project.status === "completed" ? "bg-success" : "bg-blue"}`} style={{ width: `${Math.min(p, 100)}%` }} />
    </div>
  );
}

export function Photo({ src, label, className = "" }: { src: string | null; label: string; className?: string }) {
  if (src) return <img src={src} alt="" className={`w-full object-cover ${className}`} />;
  return <div className={`flex w-full items-center justify-center bg-photo text-[13px] text-body ${className}`}>{label}</div>;
}

export async function ProjectCard({ project, heading: H = "h3" }: { project: Project; heading?: "h2" | "h3" }) {
  const locale = await getLocale();
  const t = await getTranslations("campaign");
  const { show } = await getMoney(locale);
  const title = pickText(project.title, locale);
  const summary = pickText(project.summary, locale);
  const done = project.status === "completed";
  const href = { pathname: "/sbirky/[slug]", params: { slug: project.slug } } as const;
  return (
    // Celá karta je odkaz: odkaz v nadpisu se roztáhne přes kartu (after:inset-0), tlačítko je jen vizuální.
    // Čtečka obrazovky tak slyší jeden odkaz s názvem sbírky, ne dva.
    <article className="group relative flex cursor-pointer flex-col overflow-hidden rounded-card border border-line bg-white transition-[box-shadow,border-color,transform] hover:border-field hover:shadow-panel active:scale-[.99] has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue" data-testid="card">
      <Photo src={project.cover} label={t("photo")} className="aspect-16/9 object-[50%_20%] sm:aspect-3/2" />
      {done && <span className="absolute top-3 left-3 rounded-md bg-white px-2.5 py-1 text-[13px] font-bold text-success">✓ {t("fulfilled")}</span>}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <H className="text-xl" lang={title.fallback ? "cs" : undefined}>
          <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">{title.text}</Link>
        </H>
        <p className="text-[15px] leading-normal text-body" lang={summary.fallback ? "cs" : undefined}>{summary.text}</p>
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <Progress project={project} />
          <div className="flex flex-wrap justify-between gap-x-3 text-[13px]">
            <strong>{t("of", { raised: show(project.raised), goal: show(project.goal) })}</strong>
            <span className="shrink-0 text-muted">{t("gifts", { count: project.donors })}</span>
          </div>
          <span aria-hidden="true" className={`btn ${done ? "btn-outline group-hover:bg-tint" : "btn-primary group-hover:bg-accent-hover"}`}>
            {done ? t("seeResult") : (await getTranslations("nav"))("donate")}
          </span>
        </div>
      </div>
    </article>
  );
}
