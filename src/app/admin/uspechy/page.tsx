import Link from "next/link";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { LOCALES } from "@/lib/db/types";
import { formatDate } from "@/lib/money";

export default async function Achievements() {
  await requireAdmin();
  const list = await db.adminAchievements();
  return (
    <AdminShell title="Úspěchy" action={<Link href="/admin/uspechy/novy" className="btn btn-primary">Přidat úspěch</Link>}>
      <p className="max-w-prose text-body">
        Co se fondu podařilo: předaná pomoc, dokončené projekty, poděkování. Tři nejnovější se ukazují na úvodní stránce, všechny na stránce Co se podařilo.
        Novinky ke konkrétní sbírce přidáváte u sbírky.
      </p>
      {list.length === 0 ? <p>Zatím žádný úspěch.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[15px] [&_td]:py-3 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-sm [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-line">
            <thead><tr><th>Nadpis</th><th>Datum</th><th>Na webu</th><th>Sbírka</th><th>Chybí překlad</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link font-semibold" href={`/admin/uspechy/${a.id}`}>{a.title.cs}</Link></td>
                  <td className="whitespace-nowrap">{formatDate(a.date, "cs")}</td>
                  <td>{a.published ? "Ano" : "Skrytý"}</td>
                  <td>{a.project?.title.cs ?? "–"}</td>
                  <td>{LOCALES.filter((l) => !a.title[l]).map((l) => l.toUpperCase()).join(", ") || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
