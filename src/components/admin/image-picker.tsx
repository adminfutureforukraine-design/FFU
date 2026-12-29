"use client";

import { useTransition } from "react";
import { uploadCover } from "@/app/admin/actions";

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

type Props = { id: string; label: string; value: string; onChange: (url: string) => void; onError: (text: string) => void };

/** Výběr fotky s náhledem. Fotka se nahraje hned, do formuláře se uloží jen její adresa. */
export function ImagePicker({ id, label, value, onChange, onError }: Props) {
  const [busy, start] = useTransition();
  const pick = (file: File | undefined) =>
    file && start(async () => {
      try {
        const data = new FormData();
        data.set("file", await shrink(file), "photo.jpg");
        const result = await uploadCover(data);
        if ("error" in result) onError(result.error);
        else onChange(result.url);
      } catch {
        onError("Tuhle fotku prohlížeč neumí otevřít. Zkuste JPG nebo PNG.");
      }
    });
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {value && <img src={value} alt="Náhled fotky" className="aspect-3/2 w-full max-w-sm rounded-control object-cover" />}
      <div className="flex flex-wrap items-center gap-3">
        <input id={id} type="file" accept="image/*" className="text-sm" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        {busy && <span role="status" className="text-sm text-muted">Nahrávám…</span>}
        {value && !busy && <button type="button" className="btn-small" onClick={() => onChange("")}>Odebrat fotku</button>}
      </div>
    </div>
  );
}
