"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addUpdate, deleteUpdate } from "@/app/admin/actions";
import type { ProjectUpdate } from "@/lib/db/types";
import { formatDate } from "@/lib/money";

const LANGS = [["cs", "česky"], ["en", "anglicky"], ["uk", "ukrajinsky"]] as const;

export function Updates({ projectId, updates, today }: { projectId: string; updates: ProjectUpdate[]; today: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");

  return (
    <section className="flex flex-col gap-4 border-t border-line pt-8">
      <h2 className="text-2xl">Novinky ze sbírky</h2>
      {updates.map((u) => (
        <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <span><strong>{u.title.cs}</strong> <span className="text-sm text-muted">{formatDate(u.date, "cs")}</span></span>
          <button type="button" className="btn-small" disabled={busy}
            onClick={() => confirm(`Smazat novinku „${u.title.cs}“? Nejde to vrátit.`) && start(async () => { await deleteUpdate(u.id); router.refresh(); })}>
            Smazat novinku
          </button>
        </div>
      ))}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const get = (k: string) => String(new FormData(form).get(k) ?? "");
          const texts = (k: string) => ({ cs: get(`${k}-cs`), en: get(`${k}-en`), uk: get(`${k}-uk`) });
          start(async () => {
            const result = await addUpdate({ projectId, date: get("date"), title: texts("title"), body: texts("body") });
            setError(result.error ?? "");
            if (!result.error) { form.reset(); router.refresh(); }
          });
        }}
      >
        <label className="flex max-w-48 flex-col gap-1.5 text-sm font-semibold">Datum<input type="date" name="date" defaultValue={today} className="field font-normal" /></label>
        <div className="grid gap-4 lg:grid-cols-3">
          {LANGS.map(([l, name]) => (
            <div key={l} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Nadpis {name}<input name={`title-${l}`} lang={l} maxLength={150} className="field font-normal" /></label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Text {name}<textarea name={`body-${l}`} lang={l} rows={3} maxLength={3000} className="field py-3 font-normal" /></label>
            </div>
          ))}
        </div>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button disabled={busy} className="btn btn-outline self-start">Přidat novinku</button>
      </form>
    </section>
  );
}
