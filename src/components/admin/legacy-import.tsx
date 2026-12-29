"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importLegacyShop } from "@/app/admin/actions";

/** Tlačítko pro jednorázový převod produktů ze starého webu. */
export function LegacyImport() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-line bg-soft p-5">
      <h2 className="text-lg">Převod ze starého webu</h2>
      <p className="max-w-prose text-[15px] text-body">
        Načte všechny produkty z e-shopu na futureforukraine.eu (WordPress) včetně fotek, cen, velikostí a popisů a uloží je sem.
        Trvá to asi minutu. Opakované spuštění produkty přepíše, nezdvojí. Až bude doména přesměrovaná na nový web, převod už nepůjde.
      </p>
      <button type="button" disabled={busy} className="btn btn-primary" onClick={() => start(async () => {
        const r = await importLegacyShop();
        setMessage("error" in r ? { ok: false, text: r.error } : { ok: true, text: r.text });
        router.refresh();
      })}>
        {busy ? "Převádím, chvíli to potrvá…" : "Převést produkty ze starého webu"}
      </button>
      <p role="status" className={message?.ok === false ? "text-danger" : "font-bold text-success"}>{message?.text}</p>
    </div>
  );
}
