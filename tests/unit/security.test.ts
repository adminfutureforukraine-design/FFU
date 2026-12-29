import Stripe from "stripe";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp } from "@/lib/client-ip";
import { db } from "@/lib/db";
import { cleanHtml } from "@/lib/html";
import { handleStripeEvent } from "@/lib/payments";
import { allow } from "@/lib/rate-limit";
import { contentSecurityPolicy, staticSecurityHeaders } from "@/lib/security-headers";

const h = (o: Record<string, string>) => new Headers(o);

afterEach(() => vi.unstubAllEnvs());

describe("IP návštěvníka", () => {
  it("nevěří podvržené cf-connecting-ip ani první položce x-forwarded-for", () => {
    expect(clientIp(h({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))).toBe("203.0.113.7");
  });
  it("dá přednost x-real-ip od proxy", () => {
    expect(clientIp(h({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "6.6.6.6" }))).toBe("203.0.113.9");
  });
  it("cf-connecting-ip jen se zapnutým Cloudflare", () => {
    vi.stubEnv("TRUST_CLOUDFLARE", "true");
    expect(clientIp(h({ "cf-connecting-ip": "198.51.100.1", "x-real-ip": "172.16.0.1" }))).toBe("198.51.100.1");
  });
});

describe("limit pokusů", () => {
  it("nejde vynulovat zaplavením spoustou klíčů", () => {
    expect([1, 2].map(() => allow("victim", 2, 60_000, 0))).toEqual([true, true]);
    // Útočník střídá zkoušení hesla se zaplavováním limitu novými klíči.
    for (let i = 0; i < 12_000; i++) {
      allow(`junk-${i}`, 2, 60_000, 1);
      if (i % 500 === 0) expect(allow("victim", 2, 60_000, 1)).toBe(false);
    }
    expect(allow("victim", 2, 60_000, 2)).toBe(false);
  });
});

describe("HTML z editoru", () => {
  it.each([
    '<img src=x onerror="alert(1)">',
    "<script>alert(1)</script>",
    '<a href="javascript:alert(1)">x</a>',
    '<p onclick="alert(1)">x</p>',
    '<iframe src="https://evil.example"></iframe>',
    '<svg><script>alert(1)</script></svg>',
    '<a href="data:text/html,<script>alert(1)</script>">x</a>',
  ])("odstraní %s", (html) => {
    const out = cleanHtml(html);
    expect(out).not.toMatch(/<script|onerror|onclick|javascript:|<iframe|<img|<svg|data:/i);
  });
});

describe("hlavičky", () => {
  it("CSP pustí jen skripty s nonce a zakáže vložení do rámu", () => {
    const csp = contentSecurityPolicy("abc", { dev: false, https: true });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });
  it("HSTS jen na https", () => {
    const keys = (https: boolean) => staticSecurityHeaders({ https, live: true }).map((x) => x.key);
    expect(keys(true)).toContain("Strict-Transport-Security");
    expect(keys(false)).not.toContain("Strict-Transport-Security");
  });
});

describe("Stripe: podvržená platba", () => {
  const slug = "rehabilitace-vojaku";
  const stripe = { paymentIntents: { retrieve: vi.fn().mockResolvedValue({ latest_charge: null }) } } as unknown as Stripe;
  const event = (id: string, amount: number, currency: string, livemode?: boolean) =>
    ({ type: "checkout.session.completed", livemode, data: { object: { id: "cs_x", client_reference_id: id, payment_intent: `pi_${amount}_${currency}`, payment_status: "paid", amount_total: amount, currency } } }) as unknown as Stripe.Event;
  const pending = async () =>
    (await db.createDonation({ slug, email: "a@example.com", name: "A", locale: "cs", amount: 50000, currency: "CZK", provider: "stripe" })).id;

  it("nepřipíše dar, když zaplacená částka nesedí", async () => {
    const before = (await db.project(slug))!.raised;
    const id = await pending();
    await handleStripeEvent(event(id, 100, "czk"), stripe);
    await handleStripeEvent(event(id, 50000, "eur"), stripe);
    expect((await db.donation(id))!.status).toBe("pending");
    expect((await db.project(slug))!.raised).toBe(before);
  });

  it("na testovacím webu nepřipíše ostrou událost", async () => {
    const id = await pending();
    await handleStripeEvent(event(id, 50000, "czk", true), stripe);
    expect((await db.donation(id))!.status).toBe("pending");
  });

  it("nesmyslné ID daru ignoruje", async () => {
    await expect(handleStripeEvent(event("'; drop table donations; --", 1, "czk"), stripe)).resolves.toBeUndefined();
  });
});
