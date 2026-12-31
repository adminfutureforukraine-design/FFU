import { expect, test, type Page } from "@playwright/test";

const number = async (page: Page) => Number((await page.getByTestId("raised").innerText()).replace(/\D/g, ""));

test("dar v korunách projde od sbírky až po poděkování a e-mail", async ({ page }) => {
  await page.goto("/cs/sbirky/rehabilitace-vojaku");
  const before = await number(page);
  await page.getByLabel("Přispět na sbírku").getByText("500 Kč", { exact: true }).click();
  await page.getByRole("link", { name: "Přispět 500 Kč" }).click();

  await expect(page.getByLabel("Sbírka", { exact: true })).toHaveValue("rehabilitace-vojaku");
  await page.getByRole("textbox", { name: "Jméno" }).fill("Karel Zkouška");
  await page.getByLabel("E-mail").fill("karel@example.com");
  await page.getByRole("button", { name: "Pokračovat k platbě" }).click();

  await page.getByRole("button", { name: /Zaplatit 500/ }).click();
  await expect(page.getByRole("heading", { name: "Děkujeme, Karel!" })).toBeVisible();
  await expect(page.getByText("ka***@example.com")).toBeVisible();

  await page.reload(); // obnovení stránky dar nepřičte podruhé
  await page.goto("/cs/sbirky/rehabilitace-vojaku");
  expect((await number(page)) - before).toBe(500);
  await expect(page.getByTestId("recent")).toContainText("Karel Zkouška");

  await page.goto("/admin/emaily");
  await expect(page.getByText("Komu: karel@example.com").first()).toBeVisible();
});

test("anonymní dar v eurech na ukrajinské verzi", async ({ page }) => {
  await page.goto("/uk/pidtrymaty?sbirka=odminovani");
  await page.getByLabel("Інша сума (€)").fill("12,50");
  await page.getByRole("textbox", { name: "Ім’я" }).fill("Секрет");
  await page.getByLabel("Електронна пошта").fill("anon@example.com");
  await page.getByLabel("Не показувати моє ім’я").check();
  await page.getByRole("button", { name: "Перейти до оплати" }).click();
  await page.getByRole("button", { name: /Сплатити 12,50/ }).click();
  await expect(page.getByRole("heading", { name: "Дякуємо, Секрет!" })).toBeVisible();

  await page.goto("/uk/zbory/odminovani");
  await expect(page.getByTestId("recent")).toContainText("Анонімний внесок");
  await expect(page.getByTestId("recent")).not.toContainText("Секрет");
});

test("chyba ve formuláři nesmaže, co dárce vyplnil", async ({ page }) => {
  await page.goto("/cs/prispet?castka=jina");
  await page.getByLabel("Jiná částka (Kč)").fill("5");
  await page.getByRole("textbox", { name: "Jméno" }).fill("Eva");
  await page.getByLabel("E-mail").fill("eva@example.com");
  await page.getByRole("button", { name: "Pokračovat k platbě" }).click();
  await expect(page.getByText(/Zadejte částku od 20/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Jméno" })).toHaveValue("Eva");

  await page.getByLabel("Jiná částka (Kč)").fill("250");
  await page.getByLabel("E-mail").fill("eva");
  await page.getByRole("button", { name: "Pokračovat k platbě" }).click();
  await expect(page.getByText(/Zadejte e-mail ve tvaru/)).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeFocused();
});

test("zrušená platba nic nepřičte", async ({ page }) => {
  await page.goto("/cs/sbirky/odminovani");
  const before = await number(page);
  await page.goto("/cs/prispet?sbirka=odminovani&castka=1000");
  await page.getByLabel("E-mail").fill("zrusil@example.com");
  await page.getByRole("button", { name: "Pokračovat k platbě" }).click();
  await page.getByRole("button", { name: "Zrušit platbu" }).click();
  await expect(page).toHaveURL(/sbirky\/odminovani/);
  expect(await number(page)).toBe(before);
});

test("QR platba ukáže kód s vybranou částkou a nic nepřičte", async ({ page }) => {
  await page.goto("/cs/sbirky/odminovani");
  const before = await number(page);
  await page.goto("/cs/prispet?sbirka=odminovani&castka=500");
  await page.getByText("QR platba z banky").click();
  await expect(page.getByLabel("E-mail")).toBeHidden();
  await page.getByRole("button", { name: "Zobrazit QR kód" }).click();
  const qr = page.getByTestId("qr-platba");
  await expect(qr.getByRole("heading", { name: "Zaplaťte v bankovní aplikaci" })).toBeFocused();
  await expect(qr.getByRole("img", { name: "QR kód pro platbu převodem" })).toBeVisible();
  await expect(qr).toContainText("500 Kč");

  await qr.getByRole("button", { name: "Změnit částku nebo způsob platby" }).click();
  await expect(page.getByRole("button", { name: "Zobrazit QR kód" })).toBeVisible();
  await page.goto("/cs/sbirky/odminovani");
  expect(await number(page)).toBe(before);
});

test("v eurech se QR platba nenabízí", async ({ page }) => {
  await page.goto("/uk/pidtrymaty?sbirka=odminovani");
  await expect(page.getByText("QR-оплата з банку")).toHaveCount(0);
});
