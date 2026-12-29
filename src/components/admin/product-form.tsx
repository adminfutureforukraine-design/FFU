"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProduct, saveProduct, type ProductInput } from "@/app/admin/actions";
import { LOCALES, type AdminProduct, type Locale, type Localized } from "@/lib/db/types";
import { slugify } from "@/lib/slug";
import { ImagePicker } from "./image-picker";
import { RichText } from "./rich-text";

const LANG: Record<Locale, string> = { cs: "Čeština", en: "Angličtina", uk: "Ukrajinština" };
const full = (t: Localized = {}) => ({ cs: t.cs ?? "", en: t.en ?? "", uk: t.uk ?? "" });
const group = "flex flex-col gap-1.5";
const label = "text-sm font-semibold";
const CLOTHES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

export function ProductForm({ product }: { product: AdminProduct | null }) {
  const router = useRouter();
  const [lang, setLang] = useState<Locale>("cs");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const [p, setP] = useState<ProductInput>(() => ({
    id: product?.id ?? null,
    slug: product?.slug ?? "",
    title: full(product?.title),
    summary: full(product?.summary),
    description: full(product?.description),
    category: full(product?.category),
    price: (product?.price ?? 0) / 100,
    images: product?.images ?? [],
    sizes: product?.sizes ?? [],
    inStock: product?.inStock ?? true,
    status: product?.status ?? "draft",
    sort: product?.sort ?? 0,
  }));
  const set = (patch: Partial<ProductInput>) => { setP((old) => ({ ...old, ...patch })); setMessage(null); };
  const setText = (key: "title" | "summary" | "description" | "category", l: Locale, value: string) => {
    setP((old) => ({ ...old, [key]: { ...old[key], [l]: value } }));
    setMessage(null);
  };
  const fail = (text: string) => setMessage({ ok: false, text });

  const save = () =>
    start(async () => {
      const result = await saveProduct(p);
      if ("error" in result) return fail(result.error);
      setMessage({ ok: true, text: "Uloženo." });
      if (!p.id) router.replace(`/admin/obchod/${result.id}`);
      else router.refresh();
    });
  const remove = () =>
    product && confirm(`Smazat produkt „${product.title.cs}“? Objednávky zůstanou, ale z e-shopu zmizí. Nejde to vrátit.`) &&
    start(() => deleteProduct(product.id));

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
            <input id="title" className="field" lang={lang} maxLength={150} value={p.title[lang]} onChange={(e) => setText("title", lang, e.target.value)} />
          </div>
          <div className={group}>
            <label htmlFor="category" className={label}>Kategorie</label>
            <input id="category" className="field" lang={lang} maxLength={60} aria-describedby="category-hint" value={p.category[lang]} onChange={(e) => setText("category", lang, e.target.value)} />
            <span id="category-hint" className="text-[13px] text-muted">Například Trička. Podle české kategorie se v e-shopu filtruje.</span>
          </div>
          <div className={group}>
            <label htmlFor="summary" className={label}>Krátký popis pod názvem</label>
            <textarea id="summary" className="field py-3" rows={3} lang={lang} maxLength={600} value={p.summary[lang]} onChange={(e) => setText("summary", lang, e.target.value)} />
          </div>
          <div className={group}>
            <span className={label}>Popis</span>
            <RichText key={lang} label={`Popis, ${LANG[lang]}`} value={p.description[lang]} onChange={(html) => setText("description", lang, html)} />
          </div>
          <fieldset className="flex flex-col gap-3">
            <legend className={`mb-2 ${label}`}>Fotky (první je hlavní)</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {p.images.map((src, i) => (
                <div key={`${src.slice(-40)}-${i}`} className="flex flex-col gap-2 rounded-card border border-line p-3">
                  <img src={src} alt={`Fotka ${i + 1}`} className="aspect-square w-full rounded-control object-cover" />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-small" disabled={i === 0} onClick={() => set({ images: [src, ...p.images.filter((_, j) => j !== i)] })}>Udělat hlavní</button>
                    <button type="button" className="btn-small" onClick={() => set({ images: p.images.filter((_, j) => j !== i) })}>Odebrat</button>
                  </div>
                </div>
              ))}
            </div>
            {p.images.length < 12 && (
              <ImagePicker key={p.images.length} id="product-photo" label="Přidat fotku" value="" onChange={(url) => url && set({ images: [...p.images, url] })} onError={fail} />
            )}
          </fieldset>
        </div>

        <div className="flex flex-col gap-5 rounded-card border border-line p-5">
          <div className={group}>
            <label htmlFor="status" className={label}>Stav</label>
            <select id="status" className="field" value={p.status} onChange={(e) => set({ status: e.target.value as ProductInput["status"] })}>
              <option value="draft">Koncept (na webu není vidět)</option>
              <option value="active">V prodeji</option>
            </select>
          </div>
          <div className={group}>
            <label htmlFor="price" className={label}>Cena v Kč (včetně všeho)</label>
            <input id="price" inputMode="numeric" className="field" value={p.price || ""} onChange={(e) => set({ price: Number(e.target.value.replace(/\D/g, "").slice(0, 7)) })} />
          </div>
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" className="size-5" checked={p.inStock} onChange={(e) => set({ inStock: e.target.checked })} />
            Skladem (jinak „Vyprodáno“)
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className={`mb-1 ${label}`}>Velikosti</legend>
            <p className="text-[13px] text-muted">Bez velikostí se produkt prodává rovnou. U vyprodané velikosti zrušte zaškrtnutí.</p>
            {p.sizes.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <input aria-label={`Velikost ${i + 1}`} className="field w-24 uppercase" maxLength={10} value={s.size}
                  onChange={(e) => set({ sizes: p.sizes.map((x, j) => (j === i ? { ...x, size: e.target.value } : x)) })} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={s.inStock}
                  onChange={(e) => set({ sizes: p.sizes.map((x, j) => (j === i ? { ...x, inStock: e.target.checked } : x)) })} />skladem</label>
                <button type="button" className="btn-small ml-auto" aria-label={`Odebrat velikost ${s.size || i + 1}`} onClick={() => set({ sizes: p.sizes.filter((_, j) => j !== i) })}>×</button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-small" onClick={() => set({ sizes: [...p.sizes, { size: "", inStock: true }] })}>Přidat velikost</button>
              {p.sizes.length === 0 && <button type="button" className="btn-small" onClick={() => set({ sizes: CLOTHES.map((size) => ({ size, inStock: true })) })}>XS až XXXL</button>}
            </div>
          </fieldset>
          <div className={group}>
            <label htmlFor="slug" className={label}>Adresa stránky</label>
            <input id="slug" className="field" placeholder={slugify(p.title.cs)} value={p.slug} onChange={(e) => set({ slug: e.target.value })} />
          </div>
          <div className={group}>
            <label htmlFor="sort" className={label}>Pořadí</label>
            <input id="sort" inputMode="numeric" className="field" aria-describedby="sort-hint" value={String(p.sort)} onChange={(e) => set({ sort: Number(e.target.value.replace(/[^\d-]/g, "").slice(0, 5)) || 0 })} />
            <span id="sort-hint" className="text-[13px] text-muted">Menší číslo je v e-shopu dřív. Na úvodní stránce jsou první čtyři skladem.</span>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-white py-4">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Pracuji…" : "Uložit produkt"}</button>
        {product && product.status === "active" && <a className="link" href={`/cs/obchod/${product.slug}`}>Zobrazit na webu</a>}
        {product && <button type="button" disabled={busy} className="btn-small ml-auto" onClick={remove}>Smazat produkt</button>}
        <p role="status" className={message?.ok === false ? "text-danger" : ""}>{message?.text}</p>
      </div>
    </form>
  );
}
