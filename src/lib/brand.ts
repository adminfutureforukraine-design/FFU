import { readFile } from "node:fs/promises";
import path from "node:path";

/** Barvy pro místa, kam CSS webu nedosáhne: e-maily a náhledy pro sociální sítě. Musí sedět s globals.css. */
export const BRAND = { ink: "#123955", blue: "#22688d", accent: "#f8ca43", onAccent: "#132d3d", body: "#304b5c", muted: "#526a76", soft: "#f2f6f7", track: "#dce7ea" };

/** Písmo pro náhledy. Jeden soubor s češtinou i ukrajinštinou, generátor obrázků neumí woff2. */
export const ogFont = async () => ({
  name: "Noto Sans",
  weight: 700 as const,
  data: await readFile(path.join(process.cwd(), "src/assets/noto-sans-bold.woff")),
});

/** Bílé logo fondu pro náhledy na tmavém pozadí (472 × 185 px). */
export const ogLogo = async () =>
  `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public/logo-white.png"))).toString("base64")}`;

export const ogSize = { width: 1200, height: 630 };
