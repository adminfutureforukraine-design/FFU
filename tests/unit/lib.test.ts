import { describe, expect, it } from "vitest";
import cs from "../../messages/cs.json";
import en from "../../messages/en.json";
import uk from "../../messages/uk.json";
import { spayd, validIban } from "@/lib/bank";
import { cleanHtml } from "@/lib/html";
import { parseAmount, percent, pickText, showCzk } from "@/lib/money";
import { allow } from "@/lib/rate-limit";
import { slugify } from "@/lib/slug";

/** Cesty všech textů i s názvy proměnných, aby v překladu žádná nechyběla. */
const shape = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([k, v]) =>
    typeof v === "object"
      ? shape(v, `${prefix}${k}.`)
      : `${prefix}${k}:${[...new Set([...String(v).replace(/(one|few|many|other) \{[^}]*\}/g, "").matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))].sort()}`,
  );

describe("překlady", () => {
  it.each([["en", en], ["uk", uk]])("%s má stejné texty a proměnné jako čeština", (_, messages) => {
    expect(shape(messages).sort()).toEqual(shape(cs).sort());
  });
});

describe("částky", () => {
  it.each([
    ["300", "CZK", 30000], ["1 500,50", "CZK", 150050], ["12.5", "EUR", 1250],
    ["19", "CZK", null], ["500001", "CZK", null], ["-5", "EUR", null], ["1e3", "CZK", null], ["", "CZK", null], ["5,123", "EUR", null],
  ] as const)("%s %s → %s", (input, currency, expected) => expect(parseAmount(input, currency)).toBe(expected));

  it("nesplněný cíl nikdy neukáže 100 %", () => expect(percent(99_999, 100_000)).toBe(99));
  it("přepočte koruny na eura", () => expect(showCzk(250_000, "EUR", "en", 25)).toBe("€100"));
});

it("chybějící překlad nahradí češtinou a přizná to", () => {
  expect(pickText({ cs: "Ahoj", en: " " }, "en")).toEqual({ text: "Ahoj", fallback: true });
  expect(pickText({ cs: "Ahoj", uk: "Привіт" }, "uk")).toEqual({ text: "Привіт", fallback: false });
});

it("QR Platba má tvar podle normy", () => {
  expect(spayd({ iban: "CZ65 0800 0000 1920 0014 5399", vs: "1003", message: "Odminování*" })).toBe(
    "SPD*1.0*ACC:CZ6508000000192000145399*CC:CZK*X-VS:1003*MSG:Odminovani ",
  );
  expect(spayd({ iban: "CZ6508000000192000145399", message: "Dar", amount: 50050 })).toBe(
    "SPD*1.0*ACC:CZ6508000000192000145399*AM:500.50*CC:CZK*MSG:Dar",
  );
  expect(() => spayd({ iban: "123", message: "" })).toThrow();
});

it("z textu odstraní skripty a nebezpečné odkazy", () => {
  const out = cleanHtml(`<p onclick="x()">Text<script>alert(1)</script><a href="javascript:x()">a</a><img src=x onerror=x()></p>`);
  expect(out).toBe(`<p>Text<a rel="noopener noreferrer">a</a></p>`);
});

it("adresa z názvu", () => expect(slugify("Odminování & dekontaminace!")).toBe("odminovani-dekontaminace"));

it("limit pokusů se po minutě uvolní", () => {
  expect([1, 2, 3].map(() => allow("k", 2, 1000, 0))).toEqual([true, true, false]);
  expect(allow("k", 2, 1000, 1001)).toBe(true);
});

describe("IBAN", () => {
  it("pozná platný a odhalí překlep", () => {
    expect(validIban("CZ65 0800 0000 1920 0014 5399")).toBe(true);
    expect(validIban("cz6508000000192000145399")).toBe(true);
    expect(validIban("CZ65 0800 0000 1920 0014 5398")).toBe(false);
    expect(validIban("123456789/0800")).toBe(false);
  });
});
