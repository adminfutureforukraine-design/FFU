import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/routing";
import { getFund } from "@/lib/fund";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-0 lg:gap-2">
      <h2 className="text-base tracking-normal text-white">{title}</h2>
      {children}
    </div>
  );
}

export async function Footer() {
  const [t, fund] = await Promise.all([getTranslations(), getFund()]);
  const address = fund.address.split("\n").map((l) => l.trim()).filter(Boolean);
  const social = [["Facebook", fund.facebook], ["Instagram", fund.instagram], ["X", fund.x]].filter(([, href]) => href);
  return (
    <footer id="kontakt" className="bg-deep text-[#dbe8ed] [&_a]:underline-offset-2 [&_a]:outline-accent [&_a]:hover:underline [&_a]:inline-block [&_a]:py-2 lg:[&_a]:py-0.5">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-8 pt-11 pb-8 text-sm lg:grid-cols-[1.4fr_1fr_1fr_1.25fr]">
        <div className="col-span-2 flex flex-col items-start gap-1 lg:col-span-1">
          <img src="/logo-white.png" alt="Future for Ukraine" width={472} height={185} className="mb-2 h-[52px] w-auto" />
          <span>{t("site.kind")}</span>
          <span>{t("home.aboutLegal")}</span>
        </div>
        <Column title={t("footer.help")}>
          <Link href="/sbirky">{t("nav.campaigns")}</Link>
          <Link href="/uspechy">{t("achievements.title")}</Link>
          <Link href={{ pathname: "/sbirky", hash: "firmy" }}>{t("footer.company")}</Link>
        </Column>
        <Column title={t("footer.fund")}>
          <Link href={{ pathname: "/", hash: "o-fondu" }}>{t("nav.about")}</Link>
          {fund.statute && <a href={fund.statute}>{t("footer.statute")}</a>}
          {fund.reports && <a href={fund.reports}>{t("footer.reports")}</a>}
          <Link href="/ochrana-udaju">{t("donate.privacy")}</Link>
        </Column>
        <Column title={t("footer.contact")}>
          {fund.email && <a href={`mailto:${fund.email}`}>{fund.email}</a>}
          {fund.phone && <a href={`tel:${fund.phone.replace(/\s/g, "")}`} aria-label={`${t("footer.phone")} ${fund.phone}`}>{fund.phone}</a>}
          {address.length > 0 && <address className="not-italic">{address.map((line) => <span key={line} className="block">{line}</span>)}</address>}
          {fund.companyId && <span>{t("footer.id")}: {fund.companyId}</span>}
          {social.length > 0 && (
            <span className="flex gap-4 pt-1" aria-label={t("footer.social")}>
              {social.map(([name, href]) => <a key={name} href={href} rel="noopener noreferrer">{name}</a>)}
            </span>
          )}
        </Column>
      </div>
      <div className="wrap pb-7">
        <p className="border-t border-white/15 pt-4 text-[13px]">© {fund.name}</p>
      </div>
    </footer>
  );
}
