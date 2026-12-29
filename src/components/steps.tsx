import { getTranslations } from "next-intl/server";

export async function Steps({ n }: { n: 1 | 2 | 3 }) {
  const t = await getTranslations("donate");
  return (
    <p className="flex items-center gap-2.5 text-sm font-bold text-muted">
      {t("step", { n })}
      <span aria-hidden="true" className="flex gap-1.5">
        {[1, 2, 3].map((i) => <span key={i} className={`h-[5px] w-7 rounded-full ${i <= n ? "bg-blue" : "bg-line"}`} />)}
      </span>
    </p>
  );
}
