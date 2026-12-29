import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("nákup trička s velikostí: košík, výdejní místo, zkušební platba, poděkování a objednávka v administraci", async ({ page }) => {
  await page.goto("/cs/obchod");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E-shop");
  await page.getByTestId("product").filter({ hasText: "Ukázkové tričko" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ukázkové tričko");

  // Bez velikosti nejde přidat, vyprodaná velikost nejde vybrat.
  await page.getByRole("button", { name: "Přidat do košíku" }).click();
  await expect(page.getByText("Vyberte velikost.")).toBeVisible();
  await expect(page.getByRole("radio", { name: /L – Vyprodáno/ })).toBeDisabled();
  await page.getByText("M", { exact: true }).click();
  await page.getByLabel("Počet").selectOption("2");
  await page.getByRole("button", { name: "Přidat do košíku" }).click();
  await expect(page.getByRole("status")).toContainText("Přidáno do košíku");
  await expect(page.getByRole("link", { name: "Košík, 2 položky" })).toBeVisible();

  await page.getByRole("link", { name: "Přejít do košíku" }).click();
  await expect(page.getByRole("button", { name: /Zaplatit 2\s649\sKč/ })).toBeVisible();
  await page.getByRole("button", { name: "+1" }).click();
  await expect(page.getByRole("button", { name: /Zaplatit 3\s899\sKč/ })).toBeVisible();

  await page.getByRole("button", { name: "Vybrat výdejní místo" }).click();
  await expect(page.getByText("Z-BOX Praha 8, Karlín (ukázka)")).toBeVisible();
  await page.getByLabel("Jméno a příjmení").fill("Petr Zkouška");
  await page.getByLabel("E-mail", { exact: true }).fill("petr@example.com");
  await page.getByLabel("Telefon", { exact: true }).fill("+420 777 123 456");
  await page.getByRole("checkbox", { name: /Souhlasím s obchodními podmínkami/ }).check();
  await page.getByRole("button", { name: /Zaplatit/ }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zkušební platba");
  await page.getByRole("button", { name: /Zaplatit/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Děkujeme za objednávku");
  await expect(page.getByText("3× Ukázkové tričko (M)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Košík, prázdný" })).toBeVisible();

  await page.goto("/admin/objednavky");
  await expect(page.getByRole("row").filter({ hasText: "Petr Zkouška" }).first()).toContainText("Zaplaceno, k odeslání");
  await page.getByRole("row").filter({ hasText: "Petr Zkouška" }).first().getByRole("link").click();
  await expect(page.getByText("Z-BOX Praha 8, Karlín (ukázka)")).toBeVisible();
  await page.getByLabel("Stav").selectOption("shipped");
  await page.getByRole("button", { name: "Uložit" }).click();
  await expect(page.getByRole("status")).toHaveText("Uloženo.");

  await page.goto("/admin/emaily");
  await expect(page.getByText(/Objednávka č\. \d+ – Future for Ukraine/).first()).toBeVisible();
  await expect(page.getByText(/Nová objednávka č\. \d+/).first()).toBeVisible();
});

test("doručení domů kontroluje PSČ a bez souhlasu s podmínkami se neobjedná", async ({ page }) => {
  await page.goto("/cs/obchod/ukazkovy-naramek");
  await page.getByRole("button", { name: "Přidat do košíku" }).click();
  await page.goto("/cs/kosik");
  await page.getByText("Zásilkovna na adresu").click();
  await page.getByLabel("Ulice a číslo domu").fill("Pernerova 1");
  await page.getByLabel("Město").fill("Praha");
  await page.getByLabel("PSČ").fill("186 00");
  await page.getByLabel("Jméno a příjmení").fill("Jana Test");
  await page.getByLabel("E-mail", { exact: true }).fill("jana@example.com");
  await page.getByLabel("Telefon", { exact: true }).fill("777123456");
  // Prohlížeč bez zaškrtnutého souhlasu formulář neodešle.
  await page.getByRole("button", { name: /Zaplatit/ }).click();
  await expect(page).toHaveURL(/\/kosik$/);
  await page.getByRole("checkbox", { name: /Souhlasím s obchodními podmínkami/ }).check();
  await page.getByRole("button", { name: /Zaplatit/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zkušební platba");
});

for (const url of ["/cs/obchod", "/en/shop", "/uk/mahazyn/ukazkove-tricko", "/cs/kosik", "/cs/obchodni-podminky", "/admin/obchod", "/admin/obchod/novy", "/admin/objednavky"]) {
  test(`${url}: přístupnost a chyby v konzoli`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    // Kontrast se měří v konečném stavu, ne uprostřed animace při posouvání.
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect((await page.goto(url))?.status()).toBe(200);
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished)));
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("úvodní stránka: karusel pěti náhodných produktů jede dokola, jde zastavit a vede na produkt", async ({ page }) => {
  await page.goto("/cs");
  const region = page.getByRole("region", { name: "Výběr z e-shopu" });
  await region.scrollIntoViewIfNeeded();
  // Pět skutečných karet, kopie pro nekonečnou smyčku jsou pro čtečky skryté.
  await expect(region.locator("article:not([aria-hidden])")).toHaveCount(5);
  await expect(region.getByRole("link")).toHaveCount(5);

  const center = () => region.evaluate((el) => {
    const mid = el.getBoundingClientRect().left + el.clientWidth / 2;
    const card = [...el.children].find((c) => { const r = c.getBoundingClientRect(); return r.left < mid && r.right > mid; });
    return card?.querySelector("h3")?.textContent;
  });
  const first = await center();
  // Šipka vpřed šestkrát dokola: po pěti krocích je uprostřed zase první produkt.
  for (let i = 0; i < 5; i++) { await page.getByRole("button", { name: "Další produkty" }).click(); await page.waitForTimeout(700); }
  expect(await center()).toBe(first);

  await page.getByRole("button", { name: "Zastavit posouvání" }).click();
  await expect(page.getByRole("button", { name: "Spustit posouvání" })).toHaveAttribute("aria-pressed", "true");
  const stopped = await center();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(4200);
  expect(await center()).toBe(stopped);

  await page.getByRole("link", { name: "Do e-shopu →" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E-shop");
});
