import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";

const STATUS = { pending: "Nezaplaceno", paid: "Zaplaceno", refunded: "Vráceno" };

export default async function Donations() {
  await requireAdmin();
  const donations = await db.adminDonations();
  return (
    <AdminShell title="Dary">
      <p className="text-body">Posledních 200 darů přes web. „Nezaplaceno“ znamená, že dárce platbu nedokončil.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm [&_td]:py-2.5 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-line">
          <thead><tr><th>Datum</th><th>Sbírka</th><th>Dárce</th><th>E-mail</th><th>Částka</th><th>V Kč</th><th>Stav</th><th>Potvrzení</th></tr></thead>
          <tbody>
            {donations.map((d) => (
              <tr key={d.id}>
                <td className="whitespace-nowrap">{new Date(d.createdAt).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", dateStyle: "short", timeStyle: "short" })}</td>
                <td>{d.project}</td>
                <td>{d.name ?? "–"}{d.anonymous && " (na webu anonymně)"}</td>
                <td>{d.email}</td>
                <td className="whitespace-nowrap tabular-nums">{formatMoney(d.amount, d.currency, "cs")}</td>
                <td className="whitespace-nowrap tabular-nums">{d.amountCzk ? formatMoney(d.amountCzk, "CZK", "cs") : "–"}</td>
                <td>{STATUS[d.status]}</td>
                <td>{d.wantsReceipt ? "Chce" : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
