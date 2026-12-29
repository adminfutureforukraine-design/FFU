import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import type { Achievement } from "@/lib/db/types";
import { formatDate, pickText } from "@/lib/money";

/** Karta úspěchu na úvodní stránce a na stránce Co se podařilo. */
export async function AchievementCard({ item, heading: H = "h3" }: { item: Achievement; heading?: "h2" | "h3" }) {
  const locale = await getLocale();
  const t = await getTranslations("achievements");
  const title = pickText(item.title, locale);
  const body = pickText(item.body, locale);
  const project = item.project && pickText(item.project.title, locale);
  const href = item.project ? ({ pathname: "/sbirky/[slug]", params: { slug: item.project.slug } } as const) : null;
  return (
    // S navázanou sbírkou je celá karta odkaz na ni (roztažený odkaz v nadpisu, viz ProjectCard).
    <article
      className={`relative flex flex-col overflow-hidden rounded-card border border-line bg-white ${href ? "group cursor-pointer transition-[box-shadow,border-color,transform] hover:border-field hover:shadow-panel active:scale-[.99] has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue" : ""}`}
      data-testid="achievement"
    >
      {item.image && <img src={item.image} alt="" className="aspect-16/9 w-full object-cover sm:aspect-3/2" />}
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <time dateTime={item.date} className="text-[13px] text-muted">{formatDate(item.date, locale)}</time>
        <H className="text-xl" lang={title.fallback ? "cs" : undefined}>
          {href ? <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">{title.text}</Link> : title.text}
        </H>
        {body.text && <p className="text-[15px] leading-normal whitespace-pre-line text-body" lang={body.fallback ? "cs" : undefined}>{body.text}</p>}
        {project && (
          <span className="link-strong mt-auto pt-1 text-[15px] group-hover:underline">
            {t("fromCampaign", { title: project.text })} <span aria-hidden="true">→</span>
          </span>
        )}
      </div>
    </article>
  );
}
