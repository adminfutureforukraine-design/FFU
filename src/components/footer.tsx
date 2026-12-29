import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/routing";
import { FUND } from "@/lib/fund";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <h2 className="text-base tracking-normal text-white">{title}</h2>
      {children}
    </div>
  );
}

export async function Footer() {
  const t = await getTranslations();
  return (
    <footer id="kontakt" className="bg-deep text-[#dbe8ed] [&_a]:underline-offset-2 [&_a]:outline-accent [&_a]:hover:underline">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-8 pt-11 pb-8 text-sm lg:grid-cols-[1.4fr_1fr_1fr_1.25fr]">
        <div className="col-span-2 flex flex-col items-start gap-1 lg:col-span-1">
          <img src="/logo-white.svg" alt="Future for Ukraine" width={173} height={58} className="mb-2 h-[52px] w-auto" />
          <span>{t("site.kind")}</span>
          <span>{t("home.aboutLegal")}</span>
        </div>
        <Column title={t("footer.help")}>
          <Link href="/sbirky">{t("nav.campaigns")}</Link>
          <Link href={{ pathname: "/sbirky", query: { stav: "dokoncene" } }}>{t("nav.results")}</Link>
          <Link href={{ pathname: "/sbirky", hash: "firmy" }}>{t("footer.company")}</Link>
        </Column>
        <Column title={t("footer.fund")}>
          <Link href={{ pathname: "/", hash: "o-fondu" }}>{t("nav.about")}</Link>
          <a href={FUND.statute}>{t("footer.statute")}</a>
          <Link href="/ochrana-udaju">{t("donate.privacy")}</Link>
          {/* Výroční zprávy: na starém webu nejsou, odkaz (text footer.reports) se doplní, až je fond dodá. */}
        </Column>
        <Column title={t("footer.contact")}>
          <a href={`mailto:${FUND.email}`}>{FUND.email}</a>
          <address className="not-italic">{FUND.address.map((line) => <span key={line} className="block">{line}</span>)}</address>
          <span>{t("footer.id")}: {FUND.id}</span>
        </Column>
      </div>
      <div className="wrap pb-7">
        <p className="border-t border-white/15 pt-4 text-[13px]">© Future for Ukraine</p>
      </div>
    </footer>
  );
}
