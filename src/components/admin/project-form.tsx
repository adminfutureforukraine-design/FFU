"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveProject, uploadCover, type ProjectInput } from "@/app/admin/actions";
import { LOCALES, type AdminProject, type Locale, type Localized } from "@/lib/db/types";
import { slugify } from "@/lib/slug";
import { RichText } from "./rich-text";

const LANG: Record<Locale, string> = { cs: "Čeština", en: "Angličtina", uk: "Ukrajinština" };
const full = (t: Localized = {}) => ({ cs: t.cs ?? "", en: t.en ?? "", uk: t.uk ?? "" });
const digits = (s: string) => Number(s.replace(/\D/g, "").slice(0, 10));
const group = "flex flex-col gap-1.5";
const label = "text-sm font-semibold";

/** Zmenší fotku v prohlížeči na šířku nejvýš 1600 px. Tím z ní zmizí i údaje o místě pořízení. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("toBlob"))), "image/jpeg", 0.82));
}

export function ProjectForm({ project }: { project: AdminProject | null }) {
  const router = useRouter();
  const [lang, setLang] = useState<Locale>("cs");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const [p, setP] = useState<ProjectInput>(() => ({
    id: project?.id ?? null,
    slug: project?.slug ?? "",
    title: full(project?.title),
    summary: full(project?.summary),
    description: full(project?.description),
    budget: project?.budget.map((b) => ({ label: full(b.label), amount: b.amount / 100 })) ?? [],
    goal: (project?.goal ?? 0) / 100,
    openingCzk: (project?.openingCzk ?? 0) / 100,
    openingDonors: project?.openingDonors ?? 0,
    status: project?.status ?? "draft",
    cover: project?.cover ?? "",
    variableSymbol: project?.variableSymbol ?? "",
  }));
  const set = (patch: Partial<ProjectInput>) => { setP((old) => ({ ...old, ...patch })); setMessage(null); };
  const setText = (key: "title" | "summary" | "description", l: Locale, value: string) => {
    setP((old) => ({ ...old, [key]: { ...old[key], [l]: value } }));
    setMessage(null);
  };
  const setBudget = (i: number, patch: Partial<ProjectInput["budget"][number]>) =>
    set({ budget: p.budget.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  const save = () =>
    start(async () => {
      const result = await saveProject(p);
      if ("error" in result) return setMessage({ ok: false, text: result.error });
      setMessage({ ok: true, text: "Uloženo." });
      if (!p.id) router.replace(`/admin/sbirky/${result.id}`);
      else router.refresh();
    });

  const pickPhoto = (file: File | undefined) =>
    file && start(async () => {
      try {
        const data = new FormData();
        data.set("file", await shrink(file), "cover.jpg");
        const result = await uploadCover(data);
        if ("error" in result) setMessage({ ok: false, text: result.error });
        else set({ cover: result.url });
      } catch {
        setMessage({ ok: false, text: "Tuhle fotku prohlížeč neumí otevřít. Zkuste JPG nebo PNG." });
      }
    });

  return (
    <form className="flex flex-col gap-8" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <div role="group" aria-label="Jazyk textů" className="flex flex-wrap gap-1 border-b border-line">
            {LOCALES.map((l) => (
              <button key={l} type="button" aria-pressed={l === lang} onClick={() => setLang(l)}
                className={`min-h-11 rounded-t px-4 text-[15px] ${l === lang ? "bg-ink text-white" : "hover:bg-soft"}`}>
                {LANG[l]}{!p.title[l] && " (chybí)"}
              </button>
            ))}
          </div>
          <div className={group}>
            <label htmlFor="title" className={label}>Název</label>
            <input id="title" className="field" lang={lang} maxLength={120} value={p.title[lang]} onChange={(e) => setText("title", lang, e.target.value)} />
          </div>
          <div className={group}>
            <label htmlFor="summary" className={label}>Krátký popis na kartu</label>
            <textarea id="summary" className="field py-3" rows={2} lang={lang} maxLength={300} value={p.summary[lang]} onChange={(e) => setText("summary", lang, e.target.value)} />
          </div>
          <div className={group}>
            <span className={label}>Příběh</span>
            <RichText key={lang} label={`Příběh, ${LANG[lang]}`} value={p.description[lang]} onChange={(html) => setText("description", lang, html)} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className={`mb-2 ${label}`}>Na co peníze půjdou ({LANG[lang]})</legend>
            {p.budget.map((b, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <input aria-label={`Položka ${i + 1}`} placeholder={b.label.cs || "Položka"} className="field w-auto min-w-0 flex-1 basis-52" value={b.label[lang]} onChange={(e) => setBudget(i, { label: { ...b.label, [lang]: e.target.value } })} />
                <input aria-label={`Částka položky ${i + 1} v Kč`} inputMode="numeric" className="field w-32 text-right" value={b.amount || ""} onChange={(e) => setBudget(i, { amount: digits(e.target.value) })} />
                <button type="button" className="btn-small min-h-12" aria-label={`Odebrat položku ${i + 1}`} onClick={() => set({ budget: p.budget.filter((_, j) => j !== i) })}>Odebrat</button>
              </div>
            ))}
            <button type="button" className="btn-small self-start" onClick={() => set({ budget: [...p.budget, { label: full(), amount: 0 }] })}>Přidat položku</button>
          </fieldset>
        </div>

        <div className="flex flex-col gap-5 rounded-card border border-line p-5">
          <div className={group}>
            <label htmlFor="status" className={label}>Stav</label>
            <select id="status" className="field" value={p.status} onChange={(e) => set({ status: e.target.value as ProjectInput["status"] })}>
              <option value="draft">Koncept (na webu není vidět)</option>
              <option value="active">Aktivní</option>
              <option value="completed">Dokončená</option>
            </select>
          </div>
          <div className={group}>
            <label htmlFor="goal" className={label}>Cíl v Kč</label>
            <input id="goal" inputMode="numeric" className="field" value={p.goal || ""} onChange={(e) => set({ goal: digits(e.target.value) })} />
          </div>
          <div className={group}>
            <label htmlFor="opening" className={label}>Vybráno mimo web v Kč</label>
            <input id="opening" inputMode="numeric" className="field" aria-describedby="opening-hint" value={p.openingCzk || ""} onChange={(e) => set({ openingCzk: digits(e.target.value) })} />
            <span id="opening-hint" className="text-[13px] text-muted">Převody a Donio. Dary z webu se přičítají samy.</span>
          </div>
          <div className={group}>
            <label htmlFor="opening-donors" className={label}>Počet darů mimo web</label>
            <input id="opening-donors" inputMode="numeric" className="field" value={p.openingDonors || ""} onChange={(e) => set({ openingDonors: Math.min(digits(e.target.value), 1_000_000) })} />
          </div>
          <div className={group}>
            <label htmlFor="photo" className={label}>Hlavní fotka</label>
            {p.cover && <img src={p.cover} alt="Náhled fotky" className="aspect-3/2 w-full rounded-control object-cover" />}
            <input id="photo" type="file" accept="image/*" className="text-sm" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          </div>
          <div className={group}>
            <label htmlFor="slug" className={label}>Adresa stránky</label>
            <input id="slug" className="field" aria-describedby="slug-hint" placeholder={slugify(p.title.cs)} value={p.slug} onChange={(e) => set({ slug: e.target.value })} />
            <span id="slug-hint" className="text-[13px] text-muted">Když ji po zveřejnění změníte, staré odkazy přestanou fungovat.</span>
          </div>
          <div className={group}>
            <label htmlFor="vs" className={label}>Variabilní symbol pro převody</label>
            <input id="vs" inputMode="numeric" className="field" maxLength={10} value={p.variableSymbol} onChange={(e) => set({ variableSymbol: e.target.value.replace(/\D/g, "") })} />
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-white py-4">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Pracuji…" : "Uložit sbírku"}</button>
        {project && project.status !== "draft" && <a className="link" href={`/cs/sbirky/${project.slug}`}>Zobrazit na webu</a>}
        <p role="status" className={message?.ok === false ? "text-danger" : ""}>{message?.text}</p>
      </div>
    </form>
  );
}
