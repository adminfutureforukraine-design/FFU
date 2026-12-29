import Link from "next/link";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { LOCALES } from "@/lib/db/types";
import { formatMoney, percent } from "@/lib/money";

const STATUS = { draft: "Koncept", active: "Aktivní", completed: "Dokončená" };

export default async function AdminHome() {
  await requireAdmin();
  const projects = await db.adminProjects();
  return (
    <AdminShell title="Sbírky" action={<Link href="/admin/sbirky/nova" className="btn btn-primary">Založit sbírku</Link>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[15px] [&_td]:py-3 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-sm [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-line">
          <thead><tr><th>Název</th><th>Stav</th><th>Vybráno</th><th>Cíl</th><th>%</th><th>Chybí překlad</th></tr></thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id}>
                <td><Link className="link font-semibold" href={`/admin/sbirky/${p.id}`}>{p.title.cs}</Link></td>
                <td>{STATUS[p.status]}</td>
                <td className="tabular-nums">{formatMoney(p.raised, "CZK", "cs")}</td>
                <td className="tabular-nums">{formatMoney(p.goal, "CZK", "cs")}</td>
                <td className="tabular-nums">{percent(p.raised, p.goal)}</td>
                <td>{LOCALES.filter((l) => !p.title[l]).map((l) => l.toUpperCase()).join(", ") || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
