import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DonateBox } from "@/components/donate-box";
import { Photo, Progress, ProjectCard } from "@/components/project";
import { Share } from "@/components/share";
import { StickyDonate } from "@/components/sticky-donate";
import { Link } from "@/i18n/routing";
import { bankTransfer } from "@/lib/bank";
import { db } from "@/lib/db";
import { cleanHtml } from "@/lib/html";
import { formatDate, percent, pickText } from "@/lib/money";
import { absolute, alternates } from "@/lib/seo";
import { getMoney } from "@/lib/visitor";

type Props = { params: Promise<{ slug: string }> };
const load = cache((slug: string) => db.project(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const project = await load(slug);
  if (!project) return {};
  const title = pickText(project.title, locale).text;
  const description = pickText(project.summary, locale).text;
  return { title, description, openGraph: { title, description }, alternates: alternates(locale, { pathname: "/sbirky/[slug]", params: { slug } }) };
}

const card = "flex flex-col gap-3.5";
// Stejný vzhled jako časté otázky na úvodní stránce: celý řádek je klikací, vpravo +, po rozbalení ×.
const faqItem = "group rounded-control border border-line bg-white open:border-field [&>summary]:flex [&>summary]:min-h-14 [&>summary]:cursor-pointer [&>summary]:list-none [&>summary]:items-center [&>summary]:justify-between [&>summary]:gap-4 [&>summary]:px-4 [&>summary]:py-3 [&>summary]:font-bold [&>summary::-webkit-details-marker]:hidden [&>summary]:after:grid [&>summary]:after:size-7 [&>summary]:after:shrink-0 [&>summary]:after:place-items-center [&>summary]:after:rounded-full [&>summary]:after:bg-soft [&>summary]:after:text-lg [&>summary]:after:leading-none [&>summary]:after:transition-transform [&>summary]:after:content-['+'] [&[open]>summary]:after:rotate-45 [&>:not(summary)]:px-4 [&>:not(summary)]:pb-4 [&>:not(summary)]:text-[15px] [&>:not(summary)]:leading-relaxed [&>:not(summary)]:text-body";

export default async function Campaign({ params }: Props) {
  const { slug } = await params;
  const locale = await getLocale();
  const project = await load(slug);
  if (!project) notFound();

  const t = await getTranslations();
  const c = await getTranslations("campaign");
  const { currency, show, exact } = await getMoney(locale);
  const title = pickText(project.title, locale);
  const story = pickText(project.description, locale);
  const untranslated = title.fallback || story.fallback;
  const lang = (fallback: boolean) => (fallback ? "cs" : undefined);
  const active = project.status === "active";
  const bank = active ? await bankTransfer(project.title.cs!, project.variableSymbol) : null;
  const more = (await db.projects()).filter((p) => p.status === "active" && p.slug !== slug).slice(0, 3);
  const url = absolute(locale, { pathname: "/sbirky/[slug]", params: { slug } });

  return (
    <div className="wrap flex flex-col gap-4 pt-4 pb-10 sm:pb-16">
      <nav aria-label={t("nav.breadcrumb")} className="text-sm text-muted">
        <Link href="/" className="link">{t("nav.home")}</Link> / <Link href="/sbirky" className="link">{t("nav.campaigns")}</Link> / <span lang={lang(title.fallback)}>{title.text}</span>
      </nav>
      {untranslated && <p className="rounded-control bg-test px-4 py-3 text-sm text-[#5a4520]">{c("untranslated")}</p>}

      {/* Na mobilu jde panel s částkou první, na počítači je vpravo vedle fotky a příběhu. */}
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.56fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-9">
        <aside id="darovat" aria-label={c("donateBox")} className="panel scroll-mt-4 flex flex-col gap-3.5 p-[18px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:p-7">
          <h1 className="text-[27px] lg:text-[36px]" lang={lang(title.fallback)}>{title.text}</h1>
          <div className="flex flex-col gap-2" data-testid="progress">
            <div>
              <div className="text-[31px] leading-tight font-bold tracking-tight lg:text-4xl" data-testid="raised">{show(project.raised)}</div>
              <div className="text-sm text-muted">{c("raisedOf", { goal: show(project.goal) })}</div>
            </div>
            <Progress project={project} thick />
            <div className="flex justify-between text-sm text-body">
              <span>{c("gifts", { count: project.donors })}</span>
              <b className="text-ink">{percent(project.raised, project.goal)} %</b>
            </div>
          </div>
          {active ? (
            <>
              <DonateBox key={currency} slug={slug} currency={currency} />
              <p className="text-center text-[13px] text-muted">{c("noRegistration")}</p>
            </>
          ) : (
            <p className="rounded-control bg-success-soft p-4 font-bold text-success">✓ {c("closed")}</p>
          )}
          <div className="border-t border-line pt-4"><Share url={url} title={title.text} /></div>
          {currency === "EUR" && <p className="text-[13px] text-muted">{c("approx")}</p>}
        </aside>
        <Photo src={project.cover} label={c("photo")} className="aspect-16/10 rounded-card lg:col-start-1 lg:row-start-1" />
        <div className="flex min-w-0 flex-col gap-9 lg:col-start-1 lg:row-span-2 lg:row-start-2">
          {story.text && (
            <section className={card}>
              <h2 className="text-[26px]">{c("story")}</h2>
              <div className="prose-text max-w-[70ch]" lang={lang(story.fallback)} dangerouslySetInnerHTML={{ __html: cleanHtml(story.text) }} />
            </section>
          )}
          {project.budget.length > 0 && (
            <section className={card}>
              <h2 className="text-[26px]">{c("budget")}</h2>
              <dl className="overflow-hidden rounded-[10px] border border-line text-[15px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:px-4 [&>div]:py-3.5">
                {project.budget.map((b, i) => {
                  const label = pickText(b.label, locale);
                  return <div key={i} className="border-b border-line"><dt lang={lang(label.fallback)}>{label.text}</dt><dd className="font-bold">{show(b.amount)}</dd></div>;
                })}
                <div className="bg-soft font-bold"><dt>{c("total")}</dt><dd>{show(project.goal)}</dd></div>
              </dl>
            </section>
          )}
          {project.updates.length > 0 && (
            <section className={card}>
              <h2 className="text-[26px]">{c("updates")}</h2>
              {project.updates.map((u) => {
                const [head, body] = [pickText(u.title, locale), pickText(u.body, locale)];
                return (
                  <article key={u.id} className="flex flex-col gap-1.5 border-l-4 border-accent pl-4">
                    <time dateTime={u.date} className="text-[13px] text-muted">{formatDate(u.date, locale)}</time>
                    <h3 className="text-[17px]" lang={lang(head.fallback)}>{head.text}</h3>
                    {body.text && <p className="text-sm leading-normal whitespace-pre-line text-body" lang={lang(body.fallback)}>{body.text}</p>}
                    {u.image && <img src={u.image} alt="" loading="lazy" className="mt-1.5 aspect-3/2 w-full max-w-md rounded-control object-cover" />}
                  </article>
                );
              })}
            </section>
          )}
          <section className="flex flex-col gap-2.5">
            <h2 className="mb-1 text-[26px]">{t("faq.title")}</h2>
            <details className={faqItem}><summary>{t("faq.receiptQ")}</summary><p>{t("faq.receiptA")}</p></details>
            <details className={faqItem}><summary>{t("faq.overQ")}</summary><p>{t("faq.overA")}</p></details>
            {bank && (
              <details className={faqItem}>
                <summary>{t("faq.bankQ")}</summary>
                <div className="flex flex-wrap gap-5">
                  <img src={bank.qr} alt={t("bank.qr")} width={160} height={160} />
                  <div className="flex max-w-xs flex-col gap-2">
                    <p>{bank.test ? t("bank.test") : t("bank.text")}</p>
                    <p>{t("bank.account")}: <strong>{bank.account}</strong></p>
                    {bank.vs && <p>{t("bank.vs")}: <strong>{bank.vs}</strong></p>}
                  </div>
                </div>
              </details>
            )}
          </section>
        </div>
        {project.recent.length > 0 && (
          <aside aria-labelledby="darci" className="flex flex-col gap-3 border-t border-line pt-5 lg:col-start-2 lg:row-start-3">
            <h2 id="darci" className="text-xl">{c("recent")}</h2>
            <ul data-testid="recent">
              {project.recent.map((d, i) => (
                <li key={i} className="flex justify-between gap-3 border-b border-line py-2.5 text-sm">
                  <span>{d.name ?? c("anonymous")}</span><strong>{exact(d.amount, d.currency)}</strong>
                </li>
              ))}
            </ul>
            <p className="text-[13px] text-muted">{c("recentNote")}</p>
          </aside>
        )}
      </div>

      {more.length > 0 && (
        <section className="mt-6 flex flex-col gap-6 border-t border-line pt-9">
          <h2 className="text-[27px] sm:text-[38px]">{c("more")}</h2>
          {/* Na mobilu vodorovný pás s kartami (posun prstem), od tabletu mřížka. Stránka se tak zbytečně neprodlužuje. */}
          <div className="focus-strip -mx-[18px] grid snap-x snap-mandatory scroll-px-[18px] auto-cols-[82%] grid-flow-col gap-4 overflow-x-auto px-[18px] pb-2 [scrollbar-width:none] sm:mx-0 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 [&>*]:snap-start">
            {more.map((p) => <ProjectCard key={p.id} project={p} />)}
          </div>
        </section>
      )}
      {active && (
        <>
          <div aria-hidden="true" className="h-16 lg:hidden" />
          <StickyDonate
            slug={slug}
            target="darovat"
            title={title.text}
            progress={`${show(project.raised)} · ${percent(project.raised, project.goal)} %`}
            cta={t("nav.donate")}
          />
        </>
      )}
    </div>
  );
}
