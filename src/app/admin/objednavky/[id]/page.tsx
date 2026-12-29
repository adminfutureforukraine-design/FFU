import { notFound } from "next/navigation";
import { z } from "zod";
import { OrderForm } from "@/components/admin/order-form";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", dateStyle: "medium", timeStyle: "short" }) : "–");

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const order = z.uuid().safeParse(id).success ? await db.adminOrder(id) : null;
  if (!order) notFound();
  const box = "flex flex-col gap-2 rounded-card border border-line p-5";
  return (
    <AdminShell title={`Objednávka #${order.number}`}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <section className={box}>
            <h2 className="text-lg">Zboží</h2>
            <table className="w-full text-left text-[15px] [&_td]:py-2 [&_td]:pr-3 [&_tr]:border-b [&_tr]:border-line">
              <tbody>
                {order.items.map((i) => (
                  <tr key={`${i.slug}-${i.size}`}>
                    <td className="w-14">{i.image && <img src={i.image} alt="" className="size-12 rounded-control object-cover" />}</td>
                    <td><strong>{i.qty}×</strong> {i.title.cs}{i.size && <> · velikost <strong>{i.size.toUpperCase()}</strong></>}</td>
                    <td className="text-right whitespace-nowrap tabular-nums">{formatMoney(i.price * i.qty, "CZK", "cs")}</td>
                  </tr>
                ))}
                <tr><td /><td>Doprava ({order.shipping === "point" ? "výdejní místo" : "domů"})</td><td className="text-right tabular-nums">{formatMoney(order.shippingCzk, "CZK", "cs")}</td></tr>
                <tr className="font-bold"><td /><td>Celkem</td><td className="text-right tabular-nums">{formatMoney(order.total, "CZK", "cs")}</td></tr>
              </tbody>
            </table>
          </section>
          <section className={box}>
            <h2 className="text-lg">Doručení</h2>
            {order.shipping === "point" && order.point ? (
              <p>Zásilkovna, výdejní místo <strong>{order.point.name}</strong> (ID {order.point.id})<br />{order.point.address}</p>
            ) : order.address ? (
              <p>Zásilkovna na adresu<br /><strong>{order.address.street}<br />{order.address.zip} {order.address.city}</strong></p>
            ) : null}
            <p>{order.name}<br /><a className="link" href={`mailto:${order.email}`}>{order.email}</a><br /><a className="link" href={`tel:${order.phone}`}>{order.phone}</a></p>
            {order.note && <p className="rounded-control bg-soft p-3"><strong>Poznámka zákazníka:</strong> {order.note}</p>}
          </section>
        </div>
        <aside className={box}>
          <p className="text-sm text-body">Vytvořeno {when(order.createdAt)}<br />Zaplaceno {when(order.paidAt)}<br />Odesláno {when(order.shippedAt)}<br />Jazyk {order.locale.toUpperCase()} · platba {order.provider === "demo" ? "zkušební" : "Stripe"}</p>
          <OrderForm id={order.id} status={order.status} note={order.adminNote} />
        </aside>
      </div>
    </AdminShell>
  );
}
