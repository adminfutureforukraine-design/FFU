import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("privacy"))("title") };
}

export default async function Privacy() {
  const t = await getTranslations("privacy");
  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-5 px-4 py-12">
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="text-body">{t("text")}</p>
    </div>
  );
}
