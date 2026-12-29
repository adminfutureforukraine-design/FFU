import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import type { ProjectCard as Project } from "@/lib/db/types";
import { percent, pickText } from "@/lib/money";
import { getMoney } from "@/lib/visitor";

export async function Progress({ project, thick }: { project: Pick<Project, "raised" | "goal">; thick?: boolean }) {
  const t = await getTranslations("campaign");
  const p = percent(project.raised, project.goal);
  return (
    <div role="progressbar" aria-label={t("progress", { percent: p })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(p, 100)}
      className={`${thick ? "h-3.5" : "h-2.5"} overflow-hidden rounded-full bg-line`}>
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(p, 100)}%` }} />
    </div>
  );
}

export function Photo({ src, label, className = "" }: { src: string | null; label: string; className?: string }) {
  if (src) return <img src={src} alt="" className={`w-full object-cover ${className}`} />;
  return <div className={`flex w-full items-center justify-center bg-photo text-[13px] text-muted ${className}`}>{label}</div>;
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
    <article className="relative flex flex-col overflow-hidden rounded-card border border-line" data-testid="card">
      <Photo src={project.cover} label={t("photo")} className="aspect-3/2" />
      {done && <span className="absolute top-3 left-3 rounded bg-ink px-2.5 py-1 text-xs font-semibold text-white">{t("fulfilled")}</span>}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <H className="text-xl" lang={title.fallback ? "cs" : undefined}>{title.text}</H>
        <p className="text-sm leading-normal text-body" lang={summary.fallback ? "cs" : undefined}>{summary.text}</p>
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <Progress project={project} />
          <div className="flex justify-between gap-3 text-sm">
            <strong>{t("of", { raised: show(project.raised), goal: show(project.goal) })}</strong>
            <span className="shrink-0 text-muted">{t("gifts", { count: project.donors })}</span>
          </div>
          <Link href={href} className="btn btn-outline min-h-11" aria-label={`${done ? t("seeResult") : (await getTranslations("nav"))("donate")}: ${title.text}`}>
            {done ? t("seeResult") : (await getTranslations("nav"))("donate")}
          </Link>
        </div>
      </div>
    </article>
  );
}
