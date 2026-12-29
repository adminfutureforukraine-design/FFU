import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Fotka 1 × 1 px ve formátu PNG, prohlížeč ji převede na JPG.
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("správce založí sbírku, zveřejní ji a přidá novinku", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: "Založit sbírku" }).click();
  await page.getByLabel("Název").fill("Škola v Charkově");
  await page.getByLabel("Krátký popis na kartu").fill("Nová okna pro školu.");
  const story = page.getByRole("textbox", { name: "Příběh, Čeština" });
  await story.click();
  await page.keyboard.type("Děti se vrátí do tříd.");
  await page.getByLabel("Cíl v Kč").fill("100000");
  await page.getByRole("button", { name: "Přidat položku" }).click();
  await page.getByLabel("Položka 1").fill("Okna");
  await page.getByLabel("Částka položky 1 v Kč").fill("80000");
  await page.getByLabel("Hlavní fotka").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("Náhled fotky")).toBeVisible();

  await page.getByRole("button", { name: "Angličtina" }).click();
  await page.getByLabel("Název").fill("School in Kharkiv");
  await page.getByLabel("Stav").selectOption("active");
  await page.getByRole("button", { name: "Uložit sbírku" }).click();
  await expect(page).toHaveURL(/admin\/sbirky\/[0-9a-f-]{36}/);

  await page.getByLabel("Nadpis česky").fill("Okna dorazila");
  await page.getByRole("button", { name: "Přidat novinku" }).click();
  await expect(page.getByText("Okna dorazila")).toBeVisible();

  await page.goto("/cs/sbirky/skola-v-charkove");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Škola v Charkově");
  await expect(page.getByText("Děti se vrátí do tříd.")).toBeVisible();
  await expect(page.getByText("Okna dorazila")).toBeVisible();
  await page.goto("/en/campaigns/skola-v-charkove");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("School in Kharkiv");
});

test("stejnou adresu nejde použít dvakrát", async ({ page }) => {
  await page.goto("/admin/sbirky/nova");
  await page.getByLabel("Název").fill("Rehabilitace dětí");
  await page.getByLabel("Cíl v Kč").fill("1000");
  await page.getByRole("button", { name: "Uložit sbírku" }).click();
  await expect(page.getByText("Tuhle adresu už používá jiná sbírka.")).toBeVisible();
});

for (const url of ["/admin", "/admin/sbirky/nova", "/admin/dary", "/admin/emaily"]) {
  test(`${url}: přístupnost`, async ({ page }) => {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
}
