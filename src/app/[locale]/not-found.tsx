import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col items-start gap-5 px-4 py-20">
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="text-body">{t("text")}</p>
      <Link href="/sbirky" className="btn btn-primary">{t("cta")}</Link>
    </div>
  );
}
