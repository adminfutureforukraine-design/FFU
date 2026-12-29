import Link from "next/link";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS } from "@/lib/order-status";

const when = (iso: string) => new Date(iso).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", dateStyle: "short", timeStyle: "short" });

export default async function Orders({ searchParams }: { searchParams: Promise<{ vse?: string }> }) {
  await requireAdmin();
  const all = (await searchParams).vse === "1";
  const orders = (await db.adminOrders()).filter((o) => all || o.status !== "pending");
  const waiting = orders.filter((o) => o.status === "paid").length;
  return (
    <AdminShell title="Objednávky">
      <p className="max-w-prose text-body">
        {waiting > 0 ? <strong>K odeslání: {waiting}. </strong> : null}
        Zaplacenou objednávku po předání Zásilkovně přepněte na „Odesláno“. Nezaplacené (zákazník platbu nedokončil) jsou skryté.{" "}
        <Link className="link" href={all ? "/admin/objednavky" : "/admin/objednavky?vse=1"}>{all ? "Skrýt nezaplacené" : "Ukázat i nezaplacené"}</Link>
      </p>
      {orders.length === 0 ? <p>Zatím žádná objednávka.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm [&_td]:py-2.5 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-line">
            <thead><tr><th>Číslo</th><th>Datum</th><th>Zákazník</th><th>Zboží</th><th>Doprava</th><th>Celkem</th><th>Stav</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className={o.status === "paid" ? "bg-test/40" : ""}>
                  <td><Link className="link font-bold" href={`/admin/objednavky/${o.id}`}>#{o.number}</Link></td>
                  <td className="whitespace-nowrap">{when(o.createdAt)}</td>
                  <td>{o.name}<br /><span className="text-muted">{o.email}</span></td>
                  <td>{o.items.map((i) => `${i.qty}× ${i.title.cs}${i.size ? ` (${i.size})` : ""}`).join(", ")}</td>
                  <td>{o.shipping === "point" ? "Výdejní místo" : "Domů"}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatMoney(o.total, "CZK", "cs")}</td>
                  <td>{ORDER_STATUS[o.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
