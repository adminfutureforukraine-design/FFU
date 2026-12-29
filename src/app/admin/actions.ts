"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, supabaseAuth } from "@/lib/admin";
import { db } from "@/lib/db";
import { isDemo, requireEnv } from "@/lib/env";
import { cleanHtml } from "@/lib/html";
import { slugify } from "@/lib/slug";

const text = (max: number) => z.string().trim().max(max);
const localized = (max: number) => z.object({ cs: text(max), en: text(max), uk: text(max) });
const crowns = z.number().int().min(0).max(1_000_000_000);

const Project = z.object({
  id: z.uuid().nullable(),
  slug: text(80),
  title: localized(120),
  summary: localized(300),
  description: localized(50_000),
  budget: z.array(z.object({ label: localized(120), amount: crowns })).max(30),
  goal: crowns.min(1),
  openingCzk: crowns,
  openingDonors: z.number().int().min(0).max(1_000_000),
  status: z.enum(["draft", "active", "completed"]),
  cover: z.string().max(4_000_000),
  variableSymbol: z.string().regex(/^\d{0,10}$/),
});
export type ProjectInput = z.input<typeof Project>;

/** Prázdné překlady se neukládají, web pak ukáže češtinu. */
const filled = (t: Record<string, string>) => Object.fromEntries(Object.entries(t).filter(([, v]) => v));

const FIELD: Record<string, string> = {
  title: "Název", summary: "Krátký popis", description: "Příběh", budget: "Rozpočet", goal: "Cíl",
  openingCzk: "Vybráno mimo web", openingDonors: "Počet darů mimo web", cover: "Fotka", variableSymbol: "Variabilní symbol",
};

export async function saveProject(input: ProjectInput): Promise<{ error: string } | { id: string }> {
  await requireAdmin();
  const parsed = Project.safeParse(input);
  if (!parsed.success) return { error: `Zkontrolujte pole ${FIELD[String(parsed.error.issues[0].path[0])] ?? "formuláře"}.` };
  const p = parsed.data;
  if (!p.title.cs) return { error: "Vyplňte český název." };
  const slug = slugify(p.slug || p.title.cs);
  if (!slug) return { error: "Vyplňte adresu stránky, z názvu ji nejde vytvořit." };
  if (p.cover && !/^(https:\/\/|data:image\/jpeg;base64,)/.test(p.cover) && !(isDemo && p.cover.startsWith("/demo/"))) return { error: "Fotku nahrajte znovu." };
  try {
    return await db.saveProject({
      ...p,
      slug,
      title: filled(p.title),
      summary: filled(p.summary),
      description: filled(Object.fromEntries(Object.entries(p.description).map(([l, html]) => [l, html === "<p></p>" ? "" : cleanHtml(html)]))),
      budget: p.budget.filter((b) => b.label.cs).map((b) => ({ label: filled(b.label), amount: b.amount * 100 })),
      goal: p.goal * 100,
      openingCzk: p.openingCzk * 100,
    });
  } catch (e) {
    const message = String(e);
    if (message.includes("projects_slug_key")) return { error: "Tuhle adresu už používá jiná sbírka." };
    if (message.includes("variable_symbol")) return { error: "Tenhle variabilní symbol už používá jiná sbírka." };
    console.error("Uložení sbírky selhalo", e);
    return { error: "Sbírku se nepodařilo uložit. Zkuste to znovu." };
  }
}

export async function uploadCover(data: FormData): Promise<{ error: string } | { url: string }> {
  await requireAdmin();
  const file = data.get("file");
  if (!(file instanceof File) || file.size > 2_500_000) return { error: "Fotka je moc velká." };
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { error: "Soubor není fotka." };
  if (isDemo) return { url: `data:image/jpeg;base64,${bytes.toString("base64")}` };

  const { createClient } = await import("@supabase/supabase-js");
  const bucket = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY")).storage.from("covers");
  const name = `${crypto.randomUUID()}.jpg`;
  const { error } = await bucket.upload(name, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) return { error: "Fotku se nepodařilo uložit. Zkuste to znovu." };
  return { url: bucket.getPublicUrl(name).data.publicUrl };
}

export async function addUpdate(input: { projectId: string; date: string; title: Record<string, string>; body: Record<string, string> }) {
  await requireAdmin();
  const parsed = z
    .object({ projectId: z.uuid(), date: z.iso.date(), title: localized(150), body: localized(3000) })
    .safeParse(input);
  if (!parsed.success || !parsed.data.title.cs) return { error: "Vyplňte datum a český nadpis." };
  await db.addUpdate({ ...parsed.data, title: filled(parsed.data.title), body: filled(parsed.data.body) });
  return {};
}

export async function deleteUpdate(id: string) {
  await requireAdmin();
  await db.deleteUpdate(z.uuid().parse(id));
}

export async function signIn(_: { error?: string }, data: FormData): Promise<{ error?: string }> {
  if (isDemo) redirect("/admin");
  const { error } = await (await supabaseAuth()).auth.signInWithPassword({
    email: String(data.get("email")),
    password: String(data.get("password")),
  });
  if (error) return { error: "E-mail nebo heslo nesedí." };
  redirect("/admin");
}

export async function signOut() {
  if (!isDemo) await (await supabaseAuth()).auth.signOut();
  redirect("/admin/prihlaseni");
}
