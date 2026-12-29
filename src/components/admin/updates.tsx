"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteUpdate, saveUpdate, type UpdateInput } from "@/app/admin/actions";
import type { ProjectUpdate } from "@/lib/db/types";
import { formatDate } from "@/lib/money";
import { ImagePicker } from "./image-picker";
import { full, LocalizedFields } from "./localized-fields";

const empty = (today: string): Omit<UpdateInput, "projectId"> => ({ id: null, date: today, title: full(), body: full(), image: "" });

export function Updates({ projectId, updates, today }: { projectId: string; updates: ProjectUpdate[]; today: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [u, setU] = useState(() => empty(today));
  const set = (patch: Partial<typeof u>) => { setU((old) => ({ ...old, ...patch })); setMessage(null); };
  const editing = updates.find((x) => x.id === u.id);

  const edit = (x: ProjectUpdate) => {
    setU({ id: x.id, date: x.date, title: full(x.title), body: full(x.body), image: x.image ?? "" });
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    requestAnimationFrame(() => document.getElementById("update-title-cs")?.focus());
  };

  return (
    <section className="flex flex-col gap-4 border-t border-line pt-8">
      <h2 className="text-2xl">Novinky ze sbírky</h2>
      <p className="max-w-prose text-sm text-muted">Novinky se ukazují na stránce sbírky od nejnovější. Hodí se pro průběžné zprávy: co se nakoupilo, kam pomoc dorazila, co bude dál.</p>
      {updates.length === 0 && <p className="text-body">Zatím žádná novinka.</p>}
      <ul className="flex flex-col">
        {updates.map((x) => (
          <li key={x.id} className={`flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 ${x.id === u.id ? "bg-soft" : ""}`}>
            <span className="flex items-center gap-3">
              {x.image && <img src={x.image} alt="" className="size-12 rounded-control object-cover" />}
              <span><strong>{x.title.cs}</strong> <span className="text-sm text-muted">{formatDate(x.date, "cs")}</span></span>
            </span>
            <span className="flex gap-2">
              <button type="button" className="btn-small" disabled={busy} aria-label={`Upravit novinku ${x.title.cs}`} onClick={() => edit(x)}>Upravit</button>
              <button type="button" className="btn-small" disabled={busy} aria-label={`Smazat novinku ${x.title.cs}`}
                onClick={() => confirm(`Smazat novinku „${x.title.cs}“? Nejde to vrátit.`) && start(async () => {
                  await deleteUpdate(x.id);
                  if (x.id === u.id) setU(empty(today));
                  router.refresh();
                })}>
                Smazat
              </button>
            </span>
          </li>
        ))}
      </ul>

      <form
        ref={formRef}
        className="flex scroll-mt-4 flex-col gap-4 rounded-card border border-line p-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const result = await saveUpdate({ ...u, projectId });
            if (result.error) return setMessage({ ok: false, text: result.error });
            setU(empty(today));
            setMessage({ ok: true, text: u.id ? "Novinka je upravená." : "Novinka je přidaná a už je na webu." });
            router.refresh();
          });
        }}
      >
        <h3 className="text-xl">{editing ? `Úprava novinky „${editing.title.cs}“` : "Nová novinka"}</h3>
        <label className="flex max-w-48 flex-col gap-1.5 text-sm font-semibold">
          Datum
          <input type="date" required value={u.date} onChange={(e) => set({ date: e.target.value })} className="field font-normal" />
        </label>
        <LocalizedFields prefix="update" title={u.title} body={u.body}
          onTitle={(l, v) => set({ title: { ...u.title, [l]: v } })}
          onBody={(l, v) => set({ body: { ...u.body, [l]: v } })} />
        <ImagePicker id="update-photo" label="Fotka k novince (nepovinná)" value={u.image} onChange={(image) => set({ image })} onError={(text) => setMessage({ ok: false, text })} />
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy} className="btn btn-outline">{u.id ? "Uložit změny novinky" : "Přidat novinku"}</button>
          {u.id && <button type="button" className="btn-small" onClick={() => { setU(empty(today)); setMessage(null); }}>Zrušit úpravu</button>}
          <p role="status" className={message?.ok === false ? "text-danger" : "text-success"}>{message?.text}</p>
        </div>
      </form>
    </section>
  );
}
