"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveOrder } from "@/app/admin/actions";
import type { OrderStatus } from "@/lib/db/types";
import { ORDER_STATUS } from "@/lib/order-status";

/** Změna stavu objednávky a interní poznámka (zákazník ji nevidí). Peníze se tu nevracejí, to se dělá ve Stripe. */
export function OrderForm({ id, status: initial, note: initialNote }: { id: string; status: OrderStatus; note: string }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [note, setNote] = useState(initialNote);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <form className="flex flex-col gap-4 border-t border-line pt-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveOrder({ id, status, note });
        setMessage(r.error ? { ok: false, text: r.error } : { ok: true, text: "Uloženo." });
        router.refresh();
      });
    }}>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Stav
        <select className="field font-normal" value={status} onChange={(e) => { setStatus(e.target.value as OrderStatus); setMessage(null); }}>
          {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => <option key={s} value={s}>{ORDER_STATUS[s]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Interní poznámka (např. číslo zásilky)
        <textarea rows={3} maxLength={2000} className="field py-3 font-normal" value={note} onChange={(e) => { setNote(e.target.value); setMessage(null); }} />
      </label>
      <p className="text-[13px] text-muted">Vrácení peněz se dělá ve Stripe. Po vrácení se stav přepne na „Vráceno“ sám.</p>
      <button disabled={busy} className="btn btn-primary">{busy ? "Ukládám…" : "Uložit"}</button>
      <p role="status" className={message?.ok === false ? "text-danger" : ""}>{message?.text}</p>
    </form>
  );
}
