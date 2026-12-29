"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteAchievement, saveAchievement, type AchievementInput } from "@/app/admin/actions";
import type { Achievement } from "@/lib/db/types";
import { ImagePicker } from "./image-picker";
import { full, LocalizedFields } from "./localized-fields";

type Props = { achievement: Achievement | null; projects: { id: string; title: string; draft: boolean }[]; today: string };

export function AchievementForm({ achievement, projects, today }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [a, setA] = useState<AchievementInput>(() => ({
    id: achievement?.id ?? null,
    date: achievement?.date ?? today,
    title: full(achievement?.title),
    body: full(achievement?.body),
    image: achievement?.image ?? "",
    projectId: achievement?.projectId ?? "",
    published: achievement?.published ?? true,
  }));
  const set = (patch: Partial<AchievementInput>) => { setA((old) => ({ ...old, ...patch })); setMessage(null); };

  return (
    <form
      className="flex max-w-5xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await saveAchievement(a);
          if ("error" in result) return setMessage({ ok: false, text: result.error });
          setMessage({ ok: true, text: a.published ? "Uloženo a zveřejněno." : "Uloženo. Na webu zatím není." });
          if (!a.id) router.replace(`/admin/uspechy/${result.id}`);
          else router.refresh();
        });
      }}
    >
      <div className="flex flex-wrap gap-6">
        <label className="flex w-48 flex-col gap-1.5 text-sm font-semibold">
          Datum
          <input type="date" required value={a.date} onChange={(e) => set({ date: e.target.value })} className="field font-normal" />
        </label>
        <label className="flex min-w-64 flex-1 flex-col gap-1.5 text-sm font-semibold">
          Ze sbírky (nepovinné)
          <select className="field font-normal" value={a.projectId} onChange={(e) => set({ projectId: e.target.value })}>
            <option value="">Nepatří k žádné sbírce</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}{p.draft ? " (koncept, odkaz se neukáže)" : ""}</option>)}
          </select>
        </label>
      </div>
      <LocalizedFields prefix="achievement" title={a.title} body={a.body}
        onTitle={(l, v) => set({ title: { ...a.title, [l]: v } })}
        onBody={(l, v) => set({ body: { ...a.body, [l]: v } })} />
      <ImagePicker id="achievement-photo" label="Fotka" value={a.image} onChange={(image) => set({ image })} onError={(text) => setMessage({ ok: false, text })} />
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" className="size-5" checked={a.published} onChange={(e) => set({ published: e.target.checked })} />
        Zobrazit na webu
      </label>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-white py-4">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Ukládám…" : "Uložit úspěch"}</button>
        <p role="status" className={message?.ok === false ? "text-danger" : ""}>{message?.text}</p>
        {achievement && (
          <button type="button" disabled={busy} className="btn-small ml-auto"
            onClick={() => confirm(`Smazat úspěch „${achievement.title.cs}“? Nejde to vrátit.`) && start(() => deleteAchievement(achievement.id))}>
            Smazat úspěch
          </button>
        )}
      </div>
    </form>
  );
}
