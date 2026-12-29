import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DonateBox } from "@/components/donate-box";
import { Photo, Progress, ProjectCard } from "@/components/project";
import { Share } from "@/components/share";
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
const faqItem = "rounded-control border border-line px-4 py-3.5 [&>summary]:font-semibold [&>:not(summary)]:mt-2.5 [&>:not(summary)]:text-sm [&>:not(summary)]:text-body";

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
    <div className="wrap flex flex-col gap-8 py-5 sm:gap-10 sm:pb-20">
      <nav aria-label={t("nav.breadcrumb")} className="text-sm text-muted">
        <Link href="/" className="link">{t("nav.home")}</Link> / <Link href="/sbirky" className="link">{t("nav.campaigns")}</Link> / <span lang={lang(title.fallback)}>{title.text}</span>
      </nav>
      {untranslated && <p className="rounded-control bg-soft px-4 py-3 text-sm">{c("untranslated")}</p>}

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
        <Photo src={project.cover} label={c("photo")} className="aspect-2/1 lg:aspect-16/10" />
        <aside aria-label={c("donateBox")} className="flex flex-col gap-4 rounded-card border-ink lg:border-2 lg:p-7">
          <h1 className="text-[26px] lg:text-3xl" lang={lang(title.fallback)}>{title.text}</h1>
          <div className="flex flex-col gap-2" data-testid="progress">
            <div>
              <div className="text-[28px] font-bold lg:text-[32px]" data-testid="raised">{show(project.raised)}</div>
              <div className="text-[15px] text-body">{c("raisedOf", { goal: show(project.goal) })}</div>
            </div>
            <Progress project={project} thick />
            <div className="flex justify-between text-sm text-body">
              <span>{c("gifts", { count: project.donors })}</span>
              <span>{percent(project.raised, project.goal)} %</span>
            </div>
          </div>
          {active ? (
            <>
              <DonateBox key={currency} slug={slug} currency={currency} />
              <p className="text-[13px] text-muted">{c("noRegistration")}</p>
            </>
          ) : (
            <p className="rounded-control bg-soft p-4">{c("closed")}</p>
          )}
          <div className="border-t border-line pt-4"><Share url={url} title={title.text} /></div>
          {currency === "EUR" && <p className="text-[13px] text-muted">{c("approx")}</p>}
        </aside>
      </section>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-10">
          {story.text && (
            <section className={card}>
              <h2 className="text-[26px]">{c("story")}</h2>
              <div className="prose-text max-w-[70ch]" lang={lang(story.fallback)} dangerouslySetInnerHTML={{ __html: cleanHtml(story.text) }} />
            </section>
          )}
          {project.budget.length > 0 && (
            <section className={card}>
              <h2 className="text-[26px]">{c("budget")}</h2>
              <dl className="rounded-card border border-line text-[15px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:px-4 [&>div]:py-3.5">
                {project.budget.map((b, i) => {
                  const label = pickText(b.label, locale);
                  return <div key={i} className="border-b border-line"><dt lang={lang(label.fallback)}>{label.text}</dt><dd className="font-semibold">{show(b.amount)}</dd></div>;
                })}
                <div className="bg-soft font-semibold"><dt>{c("total")}</dt><dd>{show(project.goal)}</dd></div>
              </dl>
            </section>
          )}
          {project.updates.length > 0 && (
            <section className={card}>
              <h2 className="text-[26px]">{c("updates")}</h2>
              {project.updates.map((u) => {
                const [head, body] = [pickText(u.title, locale), pickText(u.body, locale)];
                return (
                  <article key={u.id} className="flex flex-col gap-1.5 border-b border-line pb-4">
                    <time dateTime={u.date} className="text-[13px] text-muted">{formatDate(u.date, locale)}</time>
                    <h3 className="text-[17px]" lang={lang(head.fallback)}>{head.text}</h3>
                    <p className="text-sm leading-normal whitespace-pre-line text-body" lang={lang(body.fallback)}>{body.text}</p>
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
          <aside aria-labelledby="darci" className="flex flex-col gap-3">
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
        <section className="flex flex-col gap-5 border-t border-line pt-10">
          <h2 className="text-[26px]">{c("more")}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{more.map((p) => <ProjectCard key={p.id} project={p} />)}</div>
        </section>
      )}
    </div>
  );
}
