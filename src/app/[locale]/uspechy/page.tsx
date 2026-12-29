import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AchievementCard } from "@/components/achievement";
import { ProjectCard } from "@/components/project";
import { db } from "@/lib/db";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("achievements");
  return { title: t("title"), description: t("lead"), alternates: alternates(await getLocale(), "/uspechy") };
}

export default async function Achievements() {
  const t = await getTranslations("achievements");
  const [list, projects] = await Promise.all([db.achievements(), db.projects()]);
  const completed = projects.filter((p) => p.status === "completed");
  return (
    <div className="wrap flex flex-col gap-7 py-8 sm:pt-10 sm:pb-16">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl sm:text-[56px]">{t("title")}</h1>
        <p className="max-w-[680px] text-base leading-normal text-body sm:text-lg">{t("lead")}</p>
      </div>
      {list.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((a) => <AchievementCard key={a.id} item={a} heading="h2" />)}
        </div>
      ) : (
        <p className="text-body">{t("empty")}</p>
      )}
      {completed.length > 0 && (
        <section className="mt-4 flex flex-col gap-6 border-t border-line pt-9">
          <h2 className="text-[27px] sm:text-[38px]">{t("completed")}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{completed.map((p) => <ProjectCard key={p.id} project={p} />)}</div>
        </section>
      )}
    </div>
  );
}
