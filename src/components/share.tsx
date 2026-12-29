"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

export function Share({ url, title }: { url: string; title: string }) {
  const t = useTranslations("share");
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm">{t("label")}</span>
      <a className="btn-small" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}>Facebook</a>
      <a className="btn-small" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}>WhatsApp</a>
      <button
        type="button"
        className="btn-small"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
      </button>
    </div>
  );
}
