import type { Locale } from "@/lib/db/types";

export const LANGS = [["cs", "česky"], ["en", "anglicky"], ["uk", "ukrajinsky"]] as const;
export type Texts = Record<Locale, string>;
export const full = (t: Partial<Texts> = {}): Texts => ({ cs: t.cs ?? "", en: t.en ?? "", uk: t.uk ?? "" });

type Props = {
  prefix: string;
  title: Texts;
  body: Texts;
  onTitle: (l: Locale, v: string) => void;
  onBody: (l: Locale, v: string) => void;
};

/** Nadpis a text ve třech jazycích vedle sebe. Povinná je jen čeština. */
export function LocalizedFields({ prefix, title, body, onTitle, onBody }: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {LANGS.map(([l, name]) => (
        <div key={l} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Nadpis {name}{l === "cs" && " (povinný)"}
            <input id={`${prefix}-title-${l}`} lang={l} maxLength={150} className="field font-normal" value={title[l]} onChange={(e) => onTitle(l, e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Text {name}
            <textarea id={`${prefix}-body-${l}`} lang={l} rows={4} maxLength={3000} className="field py-3 font-normal" value={body[l]} onChange={(e) => onBody(l, e.target.value)} />
          </label>
        </div>
      ))}
    </div>
  );
}
