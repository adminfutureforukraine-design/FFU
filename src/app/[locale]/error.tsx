"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("error");
  return (
    <div role="alert" className="mx-auto flex w-full max-w-[600px] flex-col items-start gap-5 px-4 py-20">
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="text-body">{t("text")}</p>
      <button type="button" onClick={reset} className="btn btn-primary">{t("cta")}</button>
    </div>
  );
}
