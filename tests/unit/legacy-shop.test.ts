import { describe, expect, it } from "vitest";
import { decode, toProduct } from "@/lib/legacy-shop";

const woo = {
  id: 71218, slug: "tricko-kozak-svobody", name: "Kozák Svobody &#8211; Future for Ukraine Edition", type: "variable", is_in_stock: true,
  prices: { price: "1968", currency_code: "CZK", currency_minor_unit: 0 },
  categories: [{ name: "Trička" }],
  images: [{ src: "https://futureforukraine.eu/wp-content/uploads/2026/05/a.png" }, { src: "https://evil.example/x.png" }],
  short_description: "<p class=\"p1\">Limitované tričko &#8211; motiv kozáka.</p>\n<p><strong>Skladem</strong> · Bezpečná platba</p>",
  description: "<h2><strong>Nadpis</strong></h2><p><b style=\"background-color: #ffd40d\">100 % zisku</b></p><p onclick=\"x()\">Text <script>alert(1)</script></p><p><strong> </strong></p>",
  variations: [],
};

describe("převod ze starého e-shopu", () => {
  it("převede produkt a vyčistí texty", () => {
    const p = toProduct(woo, [{ size: "xl", inStock: true }, { size: "s", inStock: false }, { size: "m", inStock: true }], 4);
    expect(p.title.cs).toBe("Kozák Svobody – Future for Ukraine Edition");
    expect(p.summary.cs).toBe("Limitované tričko – motiv kozáka.");
    expect(p.price).toBe(196800);
    expect(p.category.cs).toBe("Trička");
    expect(p.sizes).toEqual([{ size: "S", inStock: false }, { size: "M", inStock: true }, { size: "XL", inStock: true }]);
    expect(p.images).toEqual(["https://futureforukraine.eu/wp-content/uploads/2026/05/a.png"]);
    expect(p.description.cs).toContain("<h3><strong>Nadpis</strong></h3>");
    expect(p.description.cs).toContain("<strong>100 % zisku</strong>");
    expect(p.description.cs).not.toMatch(/script|onclick|style=|<h2|<b /);
    expect(p.sort).toBe(4);
  });

  it("sjednotí kategorie", () => {
    expect(toProduct({ ...woo, categories: [{ name: "Munice" }] }, [], 1).category.cs).toBe("Nábojnice");
    expect(toProduct({ ...woo, categories: [{ name: "otvírák" }] }, [], 1).category.cs).toBe("Doplňky");
  });

  it("dekóduje HTML entity", () => expect(decode("A &amp; B &#8211; &#x2014; &nbsp;")).toBe("A & B – — \u00a0".replace("\u00a0", " ")));
});

it("obchodní podmínky převede na povolené HTML", async () => {
  const { toTerms } = await import("@/lib/legacy-shop");
  const out = toTerms('<h1>Obchodní podmínky</h1><h2 class="x">8. Doprava</h2><p style="color:red">Text <b>tučně</b></p><script>x</script><h4>Pod</h4>');
  expect(out).toBe("<h3>8. Doprava</h3><p>Text <strong>tučně</strong></p><h3>Pod</h3>");
});
