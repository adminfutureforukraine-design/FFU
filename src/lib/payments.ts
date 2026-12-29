import "server-only";
import Stripe from "stripe";
import { getPathname } from "@/i18n/routing";
import { db } from "./db";
import type { Currency, Locale, Order } from "./db/types";
import { donationEmail, fundOrderEmail, orderEmail, sendEmail } from "./email";
import { getFund } from "./fund";
import { pickText } from "./money";
import { isDemo, isLive, requireEnv, siteUrl } from "./env";

export function getStripe() {
  const key = requireEnv("STRIPE_SECRET_KEY");
  if (!isLive && !/^(sk|rk)_test_/.test(key)) {
    throw new Error("Ostrý klíč Stripe jde použít jen se SITE_LIVE=true.");
  }
  return new Stripe(key);
}

type Checkout = {
  donationId: string;
  slug: string;
  title: string;
  amount: number;
  currency: Currency;
  email: string;
  locale: Locale;
};

/** Vrátí adresu, kde dárce zaplatí. */
export async function createCheckout(c: Checkout): Promise<string> {
  const path = (href: Parameters<typeof getPathname>[0]["href"]) => siteUrl + getPathname({ locale: c.locale, href });
  if (isDemo) return getPathname({ locale: c.locale, href: { pathname: "/platba-test", query: { d: c.donationId } } });

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    submit_type: "donate",
    // Stripe Checkout ukrajinštinu nenabízí, proto angličtina.
    locale: c.locale === "uk" ? "en" : c.locale,
    customer_email: c.email,
    line_items: [
      {
        quantity: 1,
        price_data: { currency: c.currency.toLowerCase(), unit_amount: c.amount, product_data: { name: c.title } },
      },
    ],
    client_reference_id: c.donationId,
    success_url: path({ pathname: "/dekujeme", query: { d: c.donationId } }),
    cancel_url: path({ pathname: "/sbirky/[slug]", params: { slug: c.slug } }),
  });
  if (!session.url) throw new Error("Stripe nevrátil adresu platby");
  return session.url;
}

/** Jediné místo, kde se dar označí za zaplacený. Opakované volání nic nezmění. */
export async function completeDonation(id: string, ref: string, amountCzk: number) {
  const paid = await db.markPaid(id, ref, amountCzk);
  if (!paid) return false;
  try {
    await sendEmail(await donationEmail(paid), `donation-${id}`);
  } catch (e) {
    // Dar je uložený, kvůli e-mailu platbu neshodíme.
    console.error(`Potvrzení k daru ${id} se neodeslalo`, e);
  }
  return true;
}

/** Platba objednávky z e-shopu. Položky i dopravu bere z objednávky, kterou spočítala databáze. */
export async function createOrderCheckout(o: Order, shippingLabel: string): Promise<string> {
  const path = (href: Parameters<typeof getPathname>[0]["href"]) => siteUrl + getPathname({ locale: o.locale, href });
  if (isDemo) return getPathname({ locale: o.locale, href: { pathname: "/platba-test", query: { o: o.id } } });
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    locale: o.locale === "uk" ? "en" : o.locale,
    customer_email: o.email,
    line_items: [
      ...o.items.map((i) => ({
        quantity: i.qty,
        price_data: {
          currency: "czk",
          unit_amount: i.price,
          product_data: { name: `${pickText(i.title, o.locale).text}${i.size ? ` (${i.size.toUpperCase()})` : ""}` },
        },
      })),
      { quantity: 1, price_data: { currency: "czk", unit_amount: o.shippingCzk, product_data: { name: shippingLabel } } },
    ],
    client_reference_id: `order_${o.id}`,
    metadata: { order: o.id },
    success_url: path({ pathname: "/objednavka", query: { o: o.id } }),
    cancel_url: path("/kosik"),
  });
  if (!session.url) throw new Error("Stripe nevrátil adresu platby");
  return session.url;
}

/** Jediné místo, kde se objednávka označí za zaplacenou. Pošle potvrzení zákazníkovi i fondu. */
export async function completeOrder(id: string, ref: string, amountCzk: number) {
  const paid = await db.markOrderPaid(id, ref, amountCzk);
  if (!paid) return false;
  try {
    await sendEmail(await orderEmail(paid), `order-${id}`);
    const fund = await getFund();
    if (fund.email) await sendEmail(fundOrderEmail(paid, fund.email), `order-fund-${id}`);
  } catch (e) {
    console.error(`E-mail k objednávce ${id} se neodeslal`, e);
  }
  return true;
}

async function toCzk(amount: number, currency: string) {
  if (currency === "czk") return amount;
  const rate = await db.rate();
  if (currency !== "eur" || !rate) throw new Error(`Nejde přepočítat ${currency} na Kč`);
  return Math.round(amount * rate.eurCzk);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleStripeEvent(event: Stripe.Event, stripe: Pick<Stripe, "paymentIntents">) {
  // Testovací události se na ostrém webu nepřipisují a naopak.
  if (typeof event.livemode === "boolean" && event.livemode !== isLive) return;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object;
      if (s.payment_status !== "paid" || !s.client_reference_id || !s.payment_intent) return;
      const orderId = s.metadata?.order;
      if (orderId) {
        // Objednávka z e-shopu: zaplaceno musí být přesně tolik, kolik spočítala databáze, a v korunách.
        if (!UUID.test(orderId)) return;
        const order = await db.order(orderId);
        if (!order || order.provider !== "stripe" || s.currency?.toLowerCase() !== "czk" || s.amount_total !== order.total) {
          console.error(`Platba ${s.id} neodpovídá objednávce ${orderId}, nepřipsána.`);
          return;
        }
        const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent.id;
        await completeOrder(orderId, pi, order.total);
        return;
      }
      if (!UUID.test(s.client_reference_id)) return;
      // Zaplatit se musí přesně to, co dárce zadal. Jinak (jiná platba na stejném účtu Stripe,
      // pozměněná relace) se dar nepřipíše a zůstane k ručnímu prověření.
      const donation = await db.donation(s.client_reference_id);
      if (
        !donation ||
        donation.provider !== "stripe" ||
        s.amount_total !== donation.amount ||
        s.currency?.toLowerCase() !== donation.currency.toLowerCase()
      ) {
        console.error(`Platba ${s.id} neodpovídá daru ${s.client_reference_id}, nepřipsána.`);
        return;
      }
      const ref = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent.id;
      const intent = await stripe.paymentIntents.retrieve(ref, { expand: ["latest_charge.balance_transaction"] });
      const charge = intent.latest_charge;
      const balance = charge && typeof charge !== "string" ? charge.balance_transaction : null;
      // Skutečně připsaná částka před poplatky. Než ji Stripe spočítá, použije se kurz ČNB.
      const czk =
        balance && typeof balance !== "string"
          ? await toCzk(balance.amount, balance.currency)
          : await toCzk(s.amount_total!, s.currency!);
      await completeDonation(s.client_reference_id, ref, czk);
      return;
    }
    case "charge.refunded": {
      const c = event.data.object;
      const ref = typeof c.payment_intent === "string" ? c.payment_intent : c.payment_intent?.id;
      if (!ref) return;
      await db.markRefunded(ref, c.amount_refunded, c.amount);
      if (c.amount_refunded >= c.amount) await db.markOrderRefunded(ref);
      return;
    }
  }
}
