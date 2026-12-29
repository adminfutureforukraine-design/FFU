import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { outbox } from "@/lib/email";
import { getStripe, handleStripeEvent } from "@/lib/payments";
import { POST } from "@/app/api/stripe/webhook/route";

const slug = "rehabilitace-vojaku";
const secret = "whsec_unit";
const raised = async () => (await db.project(slug))!.raised;

async function pending(currency: "CZK" | "EUR", amount: number, extra = {}) {
  return (await db.createDonation({ slug, email: "eva@example.com", name: "Eva", locale: "uk", amount, currency, provider: "stripe", ...extra })).id;
}
const paidEvent = (id: string, pi: string, amount: number, currency: string, payment_status = "paid") =>
  ({ type: "checkout.session.completed", data: { object: { client_reference_id: id, payment_intent: pi, payment_status, amount_total: amount, currency } } }) as unknown as Stripe.Event;
const stripeWith = (balance: { amount: number; currency: string } | null) =>
  ({ paymentIntents: { retrieve: vi.fn().mockResolvedValue({ latest_charge: { balance_transaction: balance } }) } }) as unknown as Stripe;

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_unit");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
});

describe("Stripe", () => {
  it("odmítne ostrý klíč, dokud web není naostro", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_unit");
    expect(() => getStripe()).toThrow("SITE_LIVE");
  });

  it("odmítne zprávu s neplatným podpisem", async () => {
    const res = await POST(new Request("http://x/api", { method: "POST", body: "{}", headers: { "stripe-signature": "t=1,v1=bad" } }));
    expect(res.status).toBe(400);
  });

  it("přijme zprávu se správným podpisem", async () => {
    const body = JSON.stringify({ id: "evt_1", object: "event", type: "customer.created", data: { object: {} } });
    const signature = new Stripe("sk_test_unit").webhooks.generateTestHeaderString({ payload: body, secret });
    const res = await POST(new Request("http://x/api", { method: "POST", body, headers: { "stripe-signature": signature } }));
    expect(res.status).toBe(200);
  });

  it("přičte částku připsanou Stripem a e-mail pošle jen jednou v jazyce dárce", async () => {
    const before = await raised();
    const mails = outbox().length;
    const id = await pending("EUR", 1000);
    const event = paidEvent(id, "pi_eur", 1000, "eur");
    await handleStripeEvent(event, stripeWith({ amount: 24512, currency: "czk" }));
    await handleStripeEvent(event, stripeWith({ amount: 24512, currency: "czk" }));
    expect((await raised()) - before).toBe(24512);
    expect(outbox().length - mails).toBe(1);
    expect(outbox()[0].subject).toContain("Дякуємо");
  });

  it("když Stripe vede zůstatek v eurech, přepočte ho kurzem ČNB", async () => {
    const before = await raised();
    await handleStripeEvent(paidEvent(await pending("EUR", 2000), "pi_eur2", 2000, "eur"), stripeWith({ amount: 2000, currency: "eur" }));
    expect((await raised()) - before).toBe(50000);
  });

  it("nezaplacenou platbu nepřičte", async () => {
    const before = await raised();
    await handleStripeEvent(paidEvent(await pending("CZK", 30000), "pi_no", 30000, "czk", "unpaid"), stripeWith(null));
    expect(await raised()).toBe(before);
  });

  it("vrácenou platbu odečte", async () => {
    const before = await raised();
    await handleStripeEvent(paidEvent(await pending("CZK", 30000), "pi_back", 30000, "czk"), stripeWith({ amount: 30000, currency: "czk" }));
    await handleStripeEvent({ type: "charge.refunded", data: { object: { payment_intent: "pi_back", amount: 30000, amount_refunded: 30000 } } } as unknown as Stripe.Event, stripeWith(null));
    expect(await raised()).toBe(before);
  });

  it("jméno dárce v e-mailu nemůže vložit HTML", async () => {
    await handleStripeEvent(paidEvent(await pending("CZK", 30000, { name: "<img src=x>" }), "pi_xss", 30000, "czk"), stripeWith({ amount: 30000, currency: "czk" }));
    expect(outbox()[0].html).not.toContain("<img");
  });
});
