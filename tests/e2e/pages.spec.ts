import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  "/cs", "/en", "/uk", "/cs/sbirky", "/en/campaigns?stav=vse", "/uk/zbory/rehabilitace-deti",
  "/cs/sbirky/rehabilitace-deti", "/cs/sbirky/ukazka-dokoncena", "/en/donate", "/cs/ochrana-udaju",
  "/cs/co-se-podarilo", "/uk/uspikhy",
];

for (const url of pages) {
  test(`${url}: přístupnost, šířka a chyby v konzoli`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.emulateMedia({ reducedMotion: "reduce" });
    const response = await page.goto(url);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    // Kontrast se měří až po úvodní animaci (časové animace, ne ty řízené posunem stránky).
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished)));
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("vybraná částka a ukazatel jsou vidět bez posouvání", async ({ page }) => {
  await page.goto("/cs/sbirky/rehabilitace-deti");
  await expect(page.getByTestId("progress")).toBeInViewport({ ratio: 1 });
});

test("přepnutí jazyka zůstane na stejné sbírce, měna se pamatuje", async ({ page }) => {
  await page.goto("/cs/sbirky/rehabilitace-deti");
  await page.getByRole("button", { name: "€" }).click();
  await expect(page.getByTestId("raised")).toContainText("€");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/en/campaigns/rehabilitace-deti");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rehabilitation for children");
  await expect(page.getByTestId("raised")).toContainText("€");
  await page.getByRole("button", { name: "Kč" }).click();
  await expect(page.getByTestId("raised")).toContainText("Kč");
});

test("chybějící překlad ukáže češtinu s poznámkou", async ({ page }) => {
  await page.goto("/en/campaigns/ukazka-bez-prekladu");
  await expect(page.getByText("A translation is on its way.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sbírka bez překladu");
});

test("koncept a neznámá adresa vrací 404", async ({ request }) => {
  for (const url of ["/cs/sbirky/ukazka-koncept", "/cs/neco", "/cs/dekujeme?d=1"]) {
    expect((await request.get(url)).status()).toBe(404);
  }
});

test("úvod se otevře v jazyce prohlížeče", async ({ browser }) => {
  const context = await browser.newContext({ locale: "uk-UA" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/uk$/);
  await context.close();
});

test("náhled pro sociální sítě, sitemap a robots", async ({ request }) => {
  const image = await request.get("/uk/zbory/rehabilitace-deti/opengraph-image");
  const html = await (await request.get("/uk/zbory/rehabilitace-deti")).text();
  const og = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  const res = og ? await request.get(og.replace(/&amp;/g, "&")) : image;
  expect(res.headers()["content-type"]).toBe("image/png");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/en/campaigns/rehabilitace-deti");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
});

test("na mobilu se menu otevře tlačítkem a po výběru zavře", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Na počítači je menu vidět pořád.");
  await page.goto("/uk");
  const menu = page.getByRole("navigation", { name: "Головне меню" });
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Меню" }).click();
  await menu.getByRole("link", { name: "Збори" }).click();
  await expect(page).toHaveURL("/uk/zbory");
  await expect(menu).toBeHidden();
});

test("detail nabízí i převod s QR kódem a patička statut a kontakt", async ({ page }) => {
  await page.goto("/cs/sbirky/rehabilitace-deti");
  await page.getByText("Můžu přispět převodem na účet?").click();
  await expect(page.getByRole("img", { name: "QR kód pro platbu převodem" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Statut" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("17764343");
});

test("každý jazyk má vlastní náhled webu pro sítě", async ({ request }) => {
  for (const locale of ["cs", "en", "uk"]) {
    const html = await (await request.get(`/${locale}`)).text();
    const og = html.match(/property="og:image" content="([^"]+)"/)?.[1].replace(/&amp;/g, "&");
    expect(og).toContain(`/${locale}/`);
    expect((await request.get(og!)).headers()["content-type"]).toBe("image/png");
  }
});
