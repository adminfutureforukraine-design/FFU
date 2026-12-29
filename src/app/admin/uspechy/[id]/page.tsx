import { notFound } from "next/navigation";
import { z } from "zod";
import { AchievementForm } from "@/components/admin/achievement-form";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export default async function EditAchievement({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const projects = (await db.adminProjects()).map((p) => ({ id: p.id, title: p.title.cs ?? "", draft: p.status === "draft" }));
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  if (id === "novy") {
    return <AdminShell title="Nový úspěch"><AchievementForm achievement={null} projects={projects} today={today} /></AdminShell>;
  }
  const achievement = z.uuid().safeParse(id).success ? await db.adminAchievement(id) : null;
  if (!achievement) notFound();
  return (
    <AdminShell title={achievement.title.cs ?? ""}>
      <AchievementForm key={achievement.id} achievement={achievement} projects={projects} today={today} />
    </AdminShell>
  );
}
