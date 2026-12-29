"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSettings, type SettingsInput } from "@/app/admin/actions";
import type { Locale, Settings } from "@/lib/db/types";
import { ImagePicker } from "./image-picker";
import { RichText } from "./rich-text";
import { full, LANGS } from "./localized-fields";

const group = "flex flex-col gap-1.5";
const label = "text-sm font-semibold";
const hint = "text-[13px] text-muted";

type Key = Exclude<keyof SettingsInput, "about" | "heroImage" | "founderImage" | "shippingPoint" | "shippingHome" | "shopTerms">;
const FIELDS: { section: string; note?: string; fields: [Key, string, string?, string?][] }[] = [
  {
    section: "Fond",
    note: "Ukazuje se v patičce každé stránky.",
    fields: [
      ["name", "Název fondu"],
      ["companyId", "IČO", "8 číslic"],
      ["address", "Adresa", "Každý řádek zvlášť, například ulice a pak PSČ s městem."],
    ],
  },
  {
    section: "Kontakt",
    fields: [
      ["email", "E-mail", undefined, "email"],
      ["phone", "Telefon", "Nepovinné. Například +420 123 456 789.", "tel"],
      ["facebook", "Facebook", "Celý odkaz, začíná https://", "url"],
      ["instagram", "Instagram", "Celý odkaz, začíná https://", "url"],
      ["x", "X (dříve Twitter)", "Celý odkaz, začíná https://", "url"],
    ],
  },
  {
    section: "Donio",
    note: "Widget sbírky z Donia se ukáže na úvodní stránce pod výsledky. Když je pole prázdné, sekce na webu není.",
    fields: [["donio", "Odkaz na widget", "Například https://donio.cz/widget2/40060", "url"]],
  },
  {
    section: "Dokumenty",
    fields: [
      ["statute", "Odkaz na statut", "Celý odkaz, začíná https://", "url"],
      ["reports", "Odkaz na výroční zprávy", "Dokud je prázdný, odkaz v patičce není.", "url"],
    ],
  },
  {
    section: "Bankovní účet pro dary převodem",
    note: "Z IBAN se tvoří QR kód na stránce sbírky. Po uložení ho naskenujte bankovní aplikací a zkontrolujte, že vede na správný účet.",
    fields: [
      ["iban", "IBAN", "Například CZ65 0800 0000 1920 0014 5399. Kontrolní číslice se ověří při uložení."],
      ["accountLabel", "Číslo účtu, jak ho uvidí dárce", "Například 123456789/0800. Když je prázdné, ukáže se IBAN."],
    ],
  },
];

export function SettingsForm({ settings, hasEnvAccount }: { settings: Settings; hasEnvAccount: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [s, setS] = useState<SettingsInput>(() => ({ ...settings, about: full(settings.about) }));
  const set = (patch: Partial<SettingsInput>) => { setS((old) => ({ ...old, ...patch })); setMessage(null); };

  return (
    <form
      className="flex max-w-3xl flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await saveSettings(s);
          if ("error" in result) return setMessage({ ok: false, text: result.error });
          setS({ ...result.saved, about: full(result.saved.about) });
          setMessage({ ok: true, text: "Uloženo. Změny jsou na webu hned." });
          router.refresh();
        });
      }}
    >
      {FIELDS.map(({ section, note, fields }) => (
        <fieldset key={section} className="flex flex-col gap-4 rounded-card border border-line p-5">
          <legend className="px-1 text-lg font-bold">{section}</legend>
          {note && <p className={hint}>{note}</p>}
          {section.startsWith("Bankovní") && !s.iban && (
            <p className="rounded-control bg-soft p-3 text-sm">
              {hasEnvAccount ? "Teď se používá účet z nastavení serveru (BANK_IBAN). Po vyplnění se použije tenhle." : "Účet zatím není vyplněný, proto web platbu převodem nenabízí."}
            </p>
          )}
          {fields.map(([key, name, help, type]) => (
            <div key={key} className={group}>
              <label htmlFor={key} className={label}>{name}</label>
              {key === "address" ? (
                <textarea id={key} rows={3} className="field py-3" aria-describedby={help && `${key}-hint`} value={s[key]} onChange={(e) => set({ [key]: e.target.value })} />
              ) : (
                <input id={key} type={type ?? "text"} className="field" aria-describedby={help && `${key}-hint`} value={s[key]}
                  inputMode={key === "companyId" ? "numeric" : undefined} onChange={(e) => set({ [key]: e.target.value })} />
              )}
              {help && <span id={`${key}-hint`} className={hint}>{help}</span>}
            </div>
          ))}
        </fieldset>
      ))}

      <fieldset className="flex flex-col gap-4 rounded-card border border-line p-5">
        <legend className="px-1 text-lg font-bold">E-shop</legend>
        <p className={hint}>Doprava jen po Česku přes Zásilkovnu. Cena se připočte k objednávce. Výběr výdejního místa potřebuje na serveru proměnnou PACKETA_API_KEY.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {([["shippingPoint", "Doprava na výdejní místo (Kč)"], ["shippingHome", "Doprava domů (Kč)"]] as const).map(([key, name]) => (
            <div key={key} className={group}>
              <label htmlFor={key} className={label}>{name}</label>
              <input id={key} inputMode="numeric" className="field" value={String(s[key])}
                onChange={(e) => set({ [key]: Number(e.target.value.replace(/\D/g, "").slice(0, 4)) })} />
            </div>
          ))}
        </div>
        <div className={group}>
          <span className={label}>Obchodní podmínky e-shopu</span>
          <span className={hint}>Ukazují se na stránce Obchodní podmínky a odkazuje na ně pokladna. Závazné znění je české.</span>
          <RichText label="Obchodní podmínky" value={s.shopTerms} onChange={(shopTerms) => set({ shopTerms })} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-card border border-line p-5">
        <legend className="px-1 text-lg font-bold">Fotky na úvodní stránce</legend>
        <p className={hint}>Skutečné fotky aspoň 1600 px široké. Dokud tu fotka není, na webu se místo ní nic neukazuje.</p>
        <ImagePicker id="hero-photo" label="Úvodní fotka (vedle hlavního nadpisu)" value={s.heroImage} onChange={(heroImage) => set({ heroImage })} onError={(text) => setMessage({ ok: false, text })} />
        <ImagePicker id="founder-photo" label="Fotka zakladatele (část Kdo za fondem stojí)" value={s.founderImage} onChange={(founderImage) => set({ founderImage })} onError={(text) => setMessage({ ok: false, text })} />
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-card border border-line p-5">
        <legend className="px-1 text-lg font-bold">Kdo za fondem stojí</legend>
        <p className={hint}>Text na úvodní stránce v části o fondu. Když jazyk necháte prázdný, ukáže se výchozí text webu.</p>
        {LANGS.map(([l, name]) => (
          <div key={l} className={group}>
            <label htmlFor={`about-${l}`} className={label}>Text {name}</label>
            <textarea id={`about-${l}`} lang={l} rows={4} maxLength={2000} className="field py-3" value={s.about[l as Locale]}
              onChange={(e) => set({ about: { ...s.about, [l]: e.target.value } })} />
          </div>
        ))}
      </fieldset>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-white py-4">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Ukládám…" : "Uložit údaje"}</button>
        <p role="status" className={message?.ok === false ? "text-danger" : ""}>{message?.text}</p>
      </div>
    </form>
  );
}
