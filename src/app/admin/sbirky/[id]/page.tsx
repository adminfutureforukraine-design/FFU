import { notFound } from "next/navigation";
import { z } from "zod";
import { ProjectForm } from "@/components/admin/project-form";
import { AdminShell } from "@/components/admin/shell";
import { Updates } from "@/components/admin/updates";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export default async function EditProject({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (id === "nova") {
    return <AdminShell title="Nová sbírka"><ProjectForm project={null} /></AdminShell>;
  }
  const project = z.uuid().safeParse(id).success ? await db.adminProject(id) : null;
  if (!project) notFound();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  return (
    <AdminShell title={project.title.cs ?? ""}>
      <ProjectForm key={project.id} project={project} />
      <Updates projectId={project.id} updates={project.updates} today={today} />
    </AdminShell>
  );
}
