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

  await page.getByLabel("Nadpis česky").fill("Okna dorazil");
  await page.getByRole("button", { name: "Přidat novinku" }).click();
  await expect(page.getByText("Novinka je přidaná")).toBeVisible();
  await page.getByRole("button", { name: "Upravit novinku Okna dorazil" }).click();
  await page.getByLabel("Nadpis česky").fill("Okna dorazila");
  await page.getByLabel("Text česky").fill("Montáž bude v pondělí.");
  await page.getByLabel("Fotka k novince").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
  await expect(page.locator("form").last().getByAltText("Náhled fotky")).toBeVisible();
  await page.getByRole("button", { name: "Uložit změny novinky" }).click();
  await expect(page.getByText("Novinka je upravená.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Upravit novinku Okna dorazila" })).toBeVisible();

  await page.goto("/cs/sbirky/skola-v-charkove");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Škola v Charkově");
  await expect(page.getByText("Děti se vrátí do tříd.")).toBeVisible();
  await expect(page.getByText("Okna dorazila")).toBeVisible();
  await expect(page.getByText("Montáž bude v pondělí.")).toBeVisible();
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

test("správce upraví údaje fondu a web je hned ukáže", async ({ page }) => {
  await page.goto("/admin/udaje");
  await page.getByLabel("IBAN").fill("CZ65 0800 0000 1920 0014 5398");
  await page.getByRole("button", { name: "Uložit údaje" }).click();
  await expect(page.getByText("IBAN nesedí")).toBeVisible();
  await page.getByLabel("IBAN").fill("cz6508000000192000145399");
  await page.getByLabel("Číslo účtu, jak ho uvidí dárce").fill("19-2000145399/0800");
  await page.getByLabel("Telefon").fill("+420 777 123 456");
  await page.getByLabel("Text česky").fill("Fond založil Jan Novák v roce 2022.");
  await page.getByRole("button", { name: "Uložit údaje" }).click();
  await expect(page.getByText("Uloženo.")).toBeVisible();
  await expect(page.getByLabel("IBAN")).toHaveValue("CZ65 0800 0000 1920 0014 5399");

  await page.goto("/cs");
  await expect(page.getByText("Fond založil Jan Novák v roce 2022.")).toBeVisible();
  await expect(page.getByRole("contentinfo").getByText("+420 777 123 456")).toBeVisible();
});

test("správce přidá úspěch, skrytý na webu není", async ({ page }) => {
  await page.goto("/admin/uspechy");
  await page.getByRole("link", { name: "Přidat úspěch" }).click();
  await page.getByLabel("Datum").fill("2099-01-01");
  await page.getByLabel("Nadpis česky").fill("Nová střecha školky");
  await page.getByLabel("Ze sbírky").selectOption({ label: "Dokončená sbírka" });
  await page.getByLabel("Zobrazit na webu").uncheck();
  await page.getByRole("button", { name: "Uložit úspěch" }).click();
  await expect(page).toHaveURL(/admin\/uspechy\/[0-9a-f-]{36}/);
  await page.goto("/cs/co-se-podarilo");
  await expect(page.getByText("Nová střecha školky")).toHaveCount(0);

  await page.goBack();
  await page.getByLabel("Zobrazit na webu").check();
  await page.getByRole("button", { name: "Uložit úspěch" }).click();
  await expect(page.getByText("Uloženo a zveřejněno.")).toBeVisible();
  await page.goto("/cs");
  const first = page.getByTestId("achievement").first();
  await expect(first.getByRole("heading")).toHaveText("Nová střecha školky");
  await expect(first.getByText("Ze sbírky Dokončená sbírka")).toBeVisible();
  // Kliknutí kamkoli na kartu vede na sbírku.
  await first.click({ position: { x: 40, y: 40 } });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dokončená sbírka");
});

for (const url of ["/admin", "/admin/sbirky/nova", "/admin/dary", "/admin/emaily", "/admin/udaje", "/admin/uspechy", "/admin/uspechy/novy"]) {
  test(`${url}: přístupnost`, async ({ page }) => {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
}
