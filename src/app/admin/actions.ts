"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, supabaseAuth } from "@/lib/admin";
import { validIban } from "@/lib/bank";
import { clientIp } from "@/lib/client-ip";
import { allow } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import type { Settings as SettingsData } from "@/lib/db/types";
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

/**
 * Fotka smí být jen z našeho úložiště (bucket covers), v testovací verzi i ukázková nebo vložená přímo.
 * Cizí adresy by šly použít ke sledování návštěvníků nebo k podvržení obsahu.
 */
const okImage = (url: string) => {
  if (!url) return true;
  if (isDemo) return url.startsWith("/demo/") || /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url);
  const root = `${requireEnv("SUPABASE_URL").replace(/\/$/, "")}/storage/v1/object/public/`;
  if (!url.startsWith(root)) return false;
  const rest = url.slice(root.length);
  // covers: nahrané v administraci (vždy JPEG), products: převedené ze starého e-shopu.
  return /^covers\/[0-9a-f-]{36}\.jpg$/.test(rest) || /^products\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(rest);
};

export async function saveProject(input: ProjectInput): Promise<{ error: string } | { id: string }> {
  await requireAdmin();
  const parsed = Project.safeParse(input);
  if (!parsed.success) return { error: `Zkontrolujte pole ${FIELD[String(parsed.error.issues[0].path[0])] ?? "formuláře"}.` };
  const p = parsed.data;
  if (!p.title.cs) return { error: "Vyplňte český název." };
  const slug = slugify(p.slug || p.title.cs);
  if (!slug) return { error: "Vyplňte adresu stránky, z názvu ji nejde vytvořit." };
  if (!okImage(p.cover)) return { error: "Fotku nahrajte znovu." };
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

export async function deleteProject(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  try {
    await db.deleteProject(z.uuid().parse(id));
  } catch (e) {
    if (String(e).includes("project_has_donations")) return { error: "Sbírka už má dary, smazat ji nejde. Přepněte ji do konceptu, tím zmizí z webu." };
    throw e;
  }
  redirect("/admin");
}

const Update = z.object({
  id: z.uuid().nullable(),
  projectId: z.uuid(),
  date: z.iso.date(),
  title: localized(150),
  body: localized(3000),
  image: z.string().max(4_000_000),
});
export type UpdateInput = z.input<typeof Update>;

export async function saveUpdate(input: UpdateInput): Promise<{ error?: string }> {
  await requireAdmin();
  const parsed = Update.safeParse(input);
  if (!parsed.success || !parsed.data.title.cs) return { error: "Vyplňte datum a český nadpis." };
  const u = parsed.data;
  if (!okImage(u.image)) return { error: "Fotku nahrajte znovu." };
  try {
    await db.saveUpdate({ ...u, title: filled(u.title), body: filled(u.body) });
  } catch (e) {
    console.error("Uložení novinky selhalo", e);
    return { error: "Novinku se nepodařilo uložit. Možná ji mezitím někdo smazal, obnovte stránku." };
  }
  return {};
}

export async function deleteUpdate(id: string) {
  await requireAdmin();
  await db.deleteUpdate(z.uuid().parse(id));
}

const url = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]);
const Settings = z.object({
  name: text(150).min(1),
  companyId: z.string().trim().regex(/^\d{0,8}$/),
  address: text(300),
  email: z.union([z.literal(""), z.email().max(150)]),
  phone: z.string().trim().regex(/^[+\d ]{0,20}$/),
  statute: url,
  reports: url,
  iban: z.string().trim().max(42),
  accountLabel: text(60),
  facebook: url,
  instagram: url,
  x: url,
  // Jen widget z Donia: obsah z cizí adresy by se na webu zobrazil v rámu.
  donio: z.union([z.literal(""), z.string().trim().regex(/^https:\/\/donio\.cz\/widget2?\/\d{1,10}$/)]),
  heroImage: z.string().max(4_000_000),
  founderImage: z.string().max(4_000_000),
  shippingPoint: z.number().int().min(0).max(5000),
  shippingHome: z.number().int().min(0).max(5000),
  shopTerms: z.string().max(200_000),
  about: localized(2000),
});
export type SettingsInput = z.input<typeof Settings>;

const SETTINGS_FIELD: Record<string, string> = {
  name: "Název fondu", companyId: "IČO (8 číslic)", address: "Adresa", email: "E-mail", phone: "Telefon",
  statute: "Odkaz na statut", reports: "Odkaz na výroční zprávy", iban: "IBAN", accountLabel: "Číslo účtu",
  facebook: "Facebook", instagram: "Instagram", x: "X", donio: "Widget Donio", heroImage: "Úvodní fotka", founderImage: "Fotka zakladatele", shippingPoint: "Doprava na výdejní místo", shippingHome: "Doprava domů", shopTerms: "Obchodní podmínky", about: "Kdo za fondem stojí",
};

export async function saveSettings(input: SettingsInput): Promise<{ error: string } | { saved: SettingsData }> {
  await requireAdmin();
  const parsed = Settings.safeParse(input);
  if (!parsed.success) {
    const field = SETTINGS_FIELD[String(parsed.error.issues[0].path[0])] ?? "formuláře";
    const why = field === "Widget Donio" ? " Vložte odkaz ve tvaru https://donio.cz/widget2/40060." : field.startsWith("Odkaz") || ["Facebook", "Instagram", "X"].includes(field) ? " Odkaz musí začínat https://." : "";
    return { error: `Zkontrolujte pole ${field}.${why}` };
  }
  const s = parsed.data;
  if (!okImage(s.heroImage) || !okImage(s.founderImage)) return { error: "Fotku nahrajte znovu." };
  const iban = s.iban.replace(/\s/g, "").toUpperCase();
  if (iban && !validIban(iban)) return { error: "IBAN nesedí, nejspíš je v něm překlep. Opište ho z výpisu z banky." };
  if (!iban && s.accountLabel) return { error: "K číslu účtu vyplňte i IBAN, z něj se tvoří QR kód." };
  return { saved: await db.saveSettings({ ...s, shopTerms: s.shopTerms === "<p></p>" ? "" : cleanHtml(s.shopTerms), iban: iban.replace(/(.{4})(?=.)/g, "$1 "), about: filled(s.about) }) };
}

const AchievementSchema = z.object({
  id: z.uuid().nullable(),
  date: z.iso.date(),
  title: localized(150),
  body: localized(3000),
  image: z.string().max(4_000_000),
  projectId: z.union([z.literal(""), z.uuid()]),
  published: z.boolean(),
});
export type AchievementInput = z.input<typeof AchievementSchema>;

export async function saveAchievement(input: AchievementInput): Promise<{ error: string } | { id: string }> {
  await requireAdmin();
  const parsed = AchievementSchema.safeParse(input);
  if (!parsed.success || !parsed.data.title.cs) return { error: "Vyplňte datum a český nadpis." };
  const a = parsed.data;
  if (!okImage(a.image)) return { error: "Fotku nahrajte znovu." };
  try {
    return await db.saveAchievement({ ...a, title: filled(a.title), body: filled(a.body) });
  } catch (e) {
    console.error("Uložení úspěchu selhalo", e);
    return { error: "Úspěch se nepodařilo uložit. Zkuste to znovu." };
  }
}

export async function deleteAchievement(id: string) {
  await requireAdmin();
  await db.deleteAchievement(z.uuid().parse(id));
  redirect("/admin/uspechy");
}

const Credentials = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });
const WRONG = "E-mail nebo heslo nesedí.";

export async function signIn(_: { error?: string }, data: FormData): Promise<{ error?: string }> {
  if (isDemo) redirect("/admin");
  const parsed = Credentials.safeParse({ email: String(data.get("email") ?? "").trim().toLowerCase(), password: data.get("password") });
  if (!parsed.success) return { error: WRONG };
  const { email, password } = parsed.data;

  // Proti zkoušení hesel: 5 pokusů za 15 minut z jedné adresy a 10 na jeden účet.
  const ip = clientIp(await headers());
  if (!allow(`login:${ip}`, 5, 15 * 60_000) || !allow(`login-mail:${email}`, 10, 15 * 60_000)) {
    return { error: "Příliš mnoho pokusů o přihlášení. Zkuste to za 15 minut." };
  }

  const auth = await supabaseAuth();
  const { data: session, error } = await auth.auth.signInWithPassword({ email, password });
  if (error || !session.user) return { error: WRONG };
  // Účet, který není správce, se hned odhlásí a dostane stejnou odpověď jako špatné heslo.
  if (!(await db.isAdmin(session.user.id))) {
    await auth.auth.signOut();
    return { error: WRONG };
  }
  redirect("/admin");
}

export async function signOut() {
  if (!isDemo) await (await supabaseAuth()).auth.signOut();
  redirect("/admin/prihlaseni");
}

// ---------------------------------------------------------------- e-shop

const ProductSchema = z.object({
  id: z.uuid().nullable(),
  slug: text(80),
  title: localized(150),
  summary: localized(600),
  description: localized(50_000),
  category: localized(60),
  price: z.number().int().min(1).max(1_000_000),
  images: z.array(z.string().max(4_000_000)).max(12),
  sizes: z.array(z.object({ size: z.string().trim().min(1).max(10), inStock: z.boolean() })).max(20),
  inStock: z.boolean(),
  status: z.enum(["draft", "active"]),
  sort: z.number().int().min(-1000).max(1000),
});
export type ProductInput = z.input<typeof ProductSchema>;

export async function saveProduct(input: ProductInput): Promise<{ error: string } | { id: string }> {
  await requireAdmin();
  const parsed = ProductSchema.safeParse(input);
  if (!parsed.success) return { error: `Zkontrolujte pole ${String(parsed.error.issues[0].path[0])}.` };
  const p = parsed.data;
  if (!p.title.cs) return { error: "Vyplňte český název." };
  const slug = slugify(p.slug || p.title.cs);
  if (!slug) return { error: "Vyplňte adresu stránky, z názvu ji nejde vytvořit." };
  if (!p.images.every(okImage)) return { error: "Některou fotku nahrajte znovu." };
  const sizes = p.sizes.filter((s, i, all) => all.findIndex((x) => x.size.toLowerCase() === s.size.toLowerCase()) === i);
  try {
    return await db.saveProduct({
      ...p, slug, sizes, price: p.price * 100,
      title: filled(p.title), summary: filled(p.summary), category: filled(p.category),
      description: filled(Object.fromEntries(Object.entries(p.description).map(([l, html]) => [l, html === "<p></p>" ? "" : cleanHtml(html)]))),
    });
  } catch (e) {
    if (String(e).includes("products_slug_key")) return { error: "Tuhle adresu už používá jiný produkt." };
    console.error("Uložení produktu selhalo", e);
    return { error: "Produkt se nepodařilo uložit. Zkuste to znovu." };
  }
}

export async function deleteProduct(id: string) {
  await requireAdmin();
  await db.deleteProduct(z.uuid().parse(id));
  redirect("/admin/obchod");
}

const OrderUpdate = z.object({
  id: z.uuid(),
  status: z.enum(["pending", "paid", "shipped", "cancelled", "refunded"]),
  note: z.string().max(2000),
});

export async function saveOrder(input: z.input<typeof OrderUpdate>): Promise<{ error?: string }> {
  await requireAdmin();
  const parsed = OrderUpdate.safeParse(input);
  if (!parsed.success) return { error: "Zkontrolujte stav a poznámku." };
  await db.setOrder(parsed.data.id, parsed.data.status, parsed.data.note);
  return {};
}

/** Jednorázový převod produktů ze starého webu (WooCommerce). Jen pro přihlášeného správce. */
export async function importLegacyShop(): Promise<{ error: string } | { text: string }> {
  await requireAdmin();
  if (isDemo) return { error: "V testovací verzi se ze starého webu nic nepřevádí." };
  try {
    const { importLegacyShop: run } = await import("@/lib/legacy-shop");
    const r = await run();
    return { text: `Převedeno ${r.imported} produktů a ${r.photos} fotek.${r.terms ? " Převzaty i obchodní podmínky (Údaje fondu)." : ""}${r.failedPhotos ? ` ${r.failedPhotos} fotek se nepodařilo stáhnout, doplňte je ručně.` : ""}` };
  } catch (e) {
    console.error("Převod e-shopu selhal", e);
    return { error: "Starý web se nepodařilo načíst. Zkuste to znovu za chvíli." };
  }
}
