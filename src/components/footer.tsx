import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/routing";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <h2 className="text-sm">{title}</h2>
      {children}
    </div>
  );
}

export async function Footer() {
  const t = await getTranslations();
  return (
    <footer id="kontakt" className="border-t border-line">
      <div className="wrap grid gap-8 py-12 text-sm text-body sm:grid-cols-2 lg:grid-cols-4">
        <Column title={t("site.name")}>
          <span>{t("site.kind")}</span>
          <span>{t("home.aboutLegal")}</span>
        </Column>
        <Column title={t("footer.help")}>
          <Link className="link" href="/sbirky">{t("nav.campaigns")}</Link>
          <Link className="link" href={{ pathname: "/", hash: "vysledky" }}>{t("nav.results")}</Link>
          <Link className="link" href={{ pathname: "/sbirky", hash: "firmy" }}>{t("footer.company")}</Link>
        </Column>
        <Column title={t("footer.fund")}>
          <Link className="link" href="/ochrana-udaju">{t("donate.privacy")}</Link>
          {/* Statut a výroční zprávy: odkazy se doplní, až fond dodá dokumenty. */}
        </Column>
        <Column title={t("footer.contact")}>
          <span>{t("footer.pending")}</span>
          <span className="flex gap-3">
            <a className="link" href="https://futureforukraine.eu/">futureforukraine.eu</a>
          </span>
        </Column>
      </div>
    </footer>
  );
}
