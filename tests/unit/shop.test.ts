import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { outbox } from "@/lib/email";
import { handleStripeEvent } from "@/lib/payments";

const base = {
  name: "Eva Zkušební", email: "Eva@Example.com", phone: "+420123456789", locale: "cs", provider: "stripe",
  shipping: "home", address: { street: "Pernerova 1", city: "Praha", zip: "18600" },
};
const order = (extra: Record<string, unknown>) => db.createOrder({ ...base, ...extra });

describe("objednávka", () => {
  it("cenu spočítá databáze, cenu z prohlížeče ignoruje", async () => {
    const o = await order({ items: [{ slug: "ukazkove-tricko", size: "M", qty: 2, price: 1 }, { slug: "ukazkovy-naramek", size: null, qty: 1 }] });
    expect(o.itemsCzk).toBe(2 * 125000 + 56000);
    expect(o.shippingCzk).toBe(14900);
    expect(o.total).toBe(o.itemsCzk + 14900);
    expect(o.email).toBe("eva@example.com");
    expect(o.items[0]).toMatchObject({ slug: "ukazkove-tricko", size: "M", qty: 2, price: 125000 });
  });

  it.each([
    ["vyprodanou velikost", { slug: "ukazkove-tricko", size: "L", qty: 1 }, "size_unavailable"],
    ["neexistující velikost", { slug: "ukazkove-tricko", size: "XXXXL", qty: 1 }, "size_unavailable"],
    ["tričko bez velikosti", { slug: "ukazkove-tricko", size: null, qty: 1 }, "size_unavailable"],
    ["vyprodaný produkt", { slug: "ukazka-vyprodano", size: null, qty: 1 }, "product_unavailable"],
    ["koncept", { slug: "ukazka-koncept", size: null, qty: 1 }, "product_unavailable"],
    ["nulový počet", { slug: "ukazkovy-naramek", size: null, qty: 0 }, "bad_quantity"],
    ["záporný počet", { slug: "ukazkovy-naramek", size: null, qty: -3 }, "bad_quantity"],
  ])("odmítne %s", async (_, item, error) => {
    await expect(order({ items: [item] })).rejects.toThrow(error);
  });

  it("odmítne prázdný košík a neznámou dopravu", async () => {
    await expect(order({ items: [] })).rejects.toThrow("order_empty");
    await expect(order({ items: [{ slug: "ukazkovy-naramek", qty: 1 }], shipping: "drone" })).rejects.toThrow();
  });

  it("výdejní místo vyžaduje údaje o místě", async () => {
    await expect(order({ items: [{ slug: "ukazkovy-naramek", qty: 1 }], shipping: "point", address: null })).rejects.toThrow();
    const o = await order({ items: [{ slug: "ukazkovy-naramek", qty: 1 }], shipping: "point", address: null, point: { id: "123", name: "Z-BOX", address: "Praha" } });
    expect(o.point?.id).toBe("123");
  });
});

describe("platba objednávky ve Stripe", () => {
  const stripe = { paymentIntents: { retrieve: vi.fn() } } as unknown as Stripe;
  const paid = (id: string, amount: number, currency = "czk") =>
    ({ type: "checkout.session.completed", data: { object: { id: "cs_o", client_reference_id: `order_${id}`, metadata: { order: id }, payment_intent: `pi_${id}`, payment_status: "paid", amount_total: amount, currency } } }) as unknown as Stripe.Event;

  it("zaplatí přesnou částku jednou a pošle e-mail zákazníkovi i fondu", async () => {
    const o = await order({ items: [{ slug: "ukazkovy-naramek", qty: 1 }] });
    const before = outbox().length;
    await handleStripeEvent(paid(o.id, o.total), stripe);
    await handleStripeEvent(paid(o.id, o.total), stripe);
    expect((await db.order(o.id))!.status).toBe("paid");
    const mails = outbox().slice(0, outbox().length - before);
    expect(mails.map((m) => m.to).sort()).toEqual(["eva@example.com", "info@futureforukraine.eu"]);
    expect(mails.find((m) => m.to === "eva@example.com")!.subject).toContain(String(o.number));
  });

  it("jinou částku nebo měnu nepřipíše", async () => {
    const o = await order({ items: [{ slug: "ukazkovy-naramek", qty: 1 }] });
    await handleStripeEvent(paid(o.id, 100), stripe);
    await handleStripeEvent(paid(o.id, o.total, "eur"), stripe);
    expect((await db.order(o.id))!.status).toBe("pending");
  });

  it("jméno zákazníka v e-mailu nemůže vložit HTML", async () => {
    const o = await order({ items: [{ slug: "ukazkovy-naramek", qty: 1 }], name: "<img src=x onerror=alert(1)>" });
    await handleStripeEvent(paid(o.id, o.total), stripe);
    expect(outbox().filter((m) => m.subject.includes(String(o.number))).every((m) => !m.html.includes("<img"))).toBe(true);
  });
});
