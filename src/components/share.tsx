"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

export function Share({ url, title }: { url: string; title: string }) {
  const t = useTranslations("share");
  const [status, setStatus] = useState<"copied" | "failed" | null>(null);
  const u = encodeURIComponent(url);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 w-full text-sm text-muted">{t("label")}</span>
      <a className="btn-small" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}>Facebook</a>
      <a className="btn-small" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}>WhatsApp</a>
      <button
        type="button"
        className="btn-small"
        onClick={async () => {
          setStatus(await navigator.clipboard.writeText(url).then(() => "copied" as const, () => "failed" as const));
          setTimeout(() => setStatus(null), 2000);
        }}
      >
        <span aria-live="polite">{t(status ?? "copy")}</span>
      </button>
    </div>
  );
}
