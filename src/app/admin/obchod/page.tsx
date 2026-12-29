import Link from "next/link";
import { LegacyImport } from "@/components/admin/legacy-import";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { LOCALES } from "@/lib/db/types";
import { formatMoney } from "@/lib/money";

export default async function Products() {
  await requireAdmin();
  const list = await db.adminProducts();
  return (
    <AdminShell title="E-shop" action={<Link href="/admin/obchod/novy" className="btn btn-primary">Přidat produkt</Link>}>
      <p className="max-w-prose text-body">Produkty v e-shopu. Koncept na webu není vidět. Objednávky najdete v části Objednávky, cenu dopravy a obchodní podmínky v Údajích fondu.</p>
      {!isDemo && <LegacyImport />}
      {list.length === 0 ? <p>Zatím žádný produkt.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[15px] [&_td]:py-2.5 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-sm [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-line">
            <thead><tr><th>Produkt</th><th>Kategorie</th><th>Cena</th><th>Stav</th><th>Sklad</th><th>Chybí překlad</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link className="flex items-center gap-3 font-semibold" href={`/admin/obchod/${p.id}`}>
                      <span className="size-12 shrink-0 overflow-hidden rounded-control bg-soft">{p.image && <img src={p.image} alt="" className="size-full object-cover" />}</span>
                      <span className="link">{p.title.cs}</span>
                    </Link>
                  </td>
                  <td>{p.category.cs ?? "–"}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatMoney(p.price, "CZK", "cs")}</td>
                  <td>{p.status === "active" ? "V prodeji" : "Koncept"}</td>
                  <td>{p.inStock ? "Skladem" : "Vyprodáno"}</td>
                  <td>{LOCALES.filter((l) => !p.title[l]).map((l) => l.toUpperCase()).join(", ") || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
