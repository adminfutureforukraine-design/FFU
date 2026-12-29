import "server-only";
import { db } from "./db";
import { requireEnv } from "./env";
import { cleanHtml } from "./html";

/**
 * Jednorázový převod e-shopu ze starého webu (WordPress + WooCommerce) do Supabase.
 * Čte jen veřejné Store API pevně dané adresy a fotky z jejího /wp-content/, nic jiného.
 */
export const LEGACY_ORIGIN = "https://futureforukraine.eu";

type WooImage = { src: string };
type WooProduct = {
  id: number; slug: string; name: string; type: string; is_in_stock: boolean;
  prices: { price: string; currency_code: string; currency_minor_unit: number };
  categories: { name: string }[]; images: WooImage[]; short_description: string; description: string;
  variations: { id: number; attributes: { value: string }[] }[];
};
export type LegacyProduct = {
  slug: string; title: { cs: string }; summary: { cs: string }; description: { cs: string }; category: { cs: string };
  price: number; images: string[]; sizes: { size: string; inStock: boolean }[]; inStock: boolean; sort: number;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…" };
export const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e.toLowerCase()] ?? m));
const text = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Kategorie ze starého webu sjednocené pro filtr v e-shopu. */
const CATEGORY: Record<string, string> = {
  "otvírák": "Doplňky", "náramky": "Doplňky", "letní kšiltovky": "Kšiltovky", "zimní čepice": "Čepice",
  "trička": "Trička", "mikiny": "Mikiny", "náhrdelníky": "Náhrdelníky", "munice": "Nábojnice",
};
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

/** Z dat WooCommerce udělá produkt pro nový web. Fotky zatím s původními adresami. */
export function toProduct(p: WooProduct, variants: { size: string; inStock: boolean }[], sort: number): LegacyProduct {
  // Krátký popis: jen první odstavec, druhý je na starém webu řádek „Skladem · Bezpečná platba…“.
  const firstParagraph = p.short_description.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? p.short_description;
  const description = cleanHtml(
    p.description
      .replace(/<(\/?)h[12](\s[^>]*)?>/gi, "<$1h3>")
      .replace(/<(\/?)b(\s[^>]*)?>/gi, "<$1strong>")
      .replace(/<p[^>]*>\s*(<strong>)?\s*(<\/strong>)?\s*<\/p>/gi, ""),
  );
  const cat = p.categories[0]?.name ? decode(p.categories[0].name) : "";
  const unit = 10 ** (p.prices.currency_minor_unit ?? 0);
  return {
    slug: p.slug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, ""),
    title: { cs: decode(p.name) },
    summary: { cs: text(firstParagraph).slice(0, 600) },
    description: { cs: description },
    category: { cs: CATEGORY[cat.toLowerCase()] ?? cat },
    price: Math.round((Number(p.prices.price) / unit) * 100),
    images: p.images.map((i) => i.src).filter((src) => src.startsWith(`${LEGACY_ORIGIN}/wp-content/`)).slice(0, 12),
    sizes: variants
      .map((v) => ({ size: v.size.toUpperCase(), inStock: v.inStock }))
      .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size)),
    inStock: p.is_in_stock,
    sort,
  };
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${LEGACY_ORIGIN}${path}`, { signal: AbortSignal.timeout(20_000), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Stáhne fotku ze starého webu a nahraje ji do bucketu products. Vrátí novou adresu. */
async function copyImage(src: string): Promise<string | null> {
  if (!src.startsWith(`${LEGACY_ORIGIN}/wp-content/`)) return null;
  const res = await fetch(src, { signal: AbortSignal.timeout(30_000) });
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!res.ok || !TYPES[type]) return null;
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > 8 * 1024 * 1024) return null;
  const { createClient } = await import("@supabase/supabase-js");
  const bucket = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY")).storage.from("products");
  const name = `${crypto.randomUUID()}.${TYPES[type]}`;
  const { error } = await bucket.upload(name, bytes, { contentType: type, cacheControl: "31536000" });
  if (error) return null;
  return bucket.getPublicUrl(name).data.publicUrl;
}

/** Převede všechny produkty. Opakované spuštění produkty se stejnou adresou přepíše, nezdvojí. */
/** Obchodní podmínky ze stránky starého webu, převedené do HTML, které povoluje editor. */
export const toTerms = (html: string) =>
  // Hlavní nadpis (h1) vynechá, stránka má vlastní.
  cleanHtml(html.replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, "").replace(/<(\/?)h[1-6](\s[^>]*)?>/gi, (_, close: string) => `<${close}h3>`).replace(/<(\/?)b(\s[^>]*)?>/gi, "<$1strong>"));

export async function importLegacyShop(): Promise<{ imported: number; photos: number; failedPhotos: number; terms: boolean }> {
  const list = await getJson<WooProduct[]>("/wp-json/wc/store/v1/products?per_page=100");
  const existing = new Map((await db.adminProducts()).map((p) => [p.slug, p.id]));
  let photos = 0;
  let failedPhotos = 0;
  for (const [i, p] of list.entries()) {
    const variants = [];
    if (p.type === "variable") {
      for (const v of p.variations) {
        const detail = await getJson<WooProduct>(`/wp-json/wc/store/v1/products/${v.id}`);
        variants.push({ size: v.attributes.map((a) => a.value).join(" "), inStock: detail.is_in_stock });
      }
    }
    const product = toProduct(p, variants, i + 1);
    const images: string[] = [];
    for (const src of product.images) {
      const url = await copyImage(src).catch(() => null);
      if (url) { images.push(url); photos++; } else failedPhotos++;
    }
    await db.saveProduct({ ...product, id: existing.get(product.slug) ?? null, images, status: "active" });
  }
  // Obchodní podmínky jen tehdy, když je správce ještě nevyplnil.
  let terms = false;
  const settings = await db.settings();
  if (!settings.shopTerms) {
    const pages = await getJson<{ content: { rendered: string } }[]>("/wp-json/wp/v2/pages?slug=obchodni-podminky-e-shopu").catch(() => []);
    const html = pages[0]?.content.rendered ? toTerms(pages[0].content.rendered) : "";
    if (html) {
      await db.saveSettings({ ...settings, shopTerms: html });
      terms = true;
    }
  }
  return { imported: list.length, photos, failedPhotos, terms };
}
