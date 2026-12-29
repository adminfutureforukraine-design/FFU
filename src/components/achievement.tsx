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
  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-white" data-testid="achievement">
      {item.image && <img src={item.image} alt="" className="aspect-3/2 w-full object-cover" />}
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <time dateTime={item.date} className="text-[13px] text-muted">{formatDate(item.date, locale)}</time>
        <H className="text-xl" lang={title.fallback ? "cs" : undefined}>{title.text}</H>
        {body.text && <p className="text-[15px] leading-normal whitespace-pre-line text-body" lang={body.fallback ? "cs" : undefined}>{body.text}</p>}
        {item.project && project && (
          <Link href={{ pathname: "/sbirky/[slug]", params: { slug: item.project.slug } }} className="link-strong mt-auto pt-1 text-[15px]">
            {t("fromCampaign", { title: project.text })}
          </Link>
        )}
      </div>
    </article>
  );
}
