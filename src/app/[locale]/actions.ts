"use server";

import { hasLocale } from "next-intl";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPathname, routing } from "@/i18n/routing";
import { bankTransfer, type BankTransfer } from "@/lib/bank";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { parseAmount, pickText } from "@/lib/money";
import { completeDonation, completeOrder, createCheckout, createOrderCheckout } from "@/lib/payments";
import { clientIp } from "@/lib/client-ip";
import { allow } from "@/lib/rate-limit";

export type DonateState = { error?: "amount" | "email" | "receipt" | "tooMany" | "payment" | "campaign"; bank?: BankTransfer };

const Form = z.object({
  slug: z.string().max(100).regex(/^[a-z0-9-]*$/),
  locale: z.enum(routing.locales),
  currency: z.enum(["CZK", "EUR"]),
  method: z.enum(["card", "qr"]).default("card"),
  preset: z.string().max(20).default(""),
  custom: z.string().max(20).default(""),
  name: z.string().trim().max(100).default(""),
  email: z.string().trim().max(200).default(""),
  anonymous: z.string().optional(),
  consent: z.string().optional(),
  receipt: z.string().optional(),
  receiptName: z.string().trim().max(200).default(""),
  receiptAddress: z.string().trim().max(300).default(""),
  receiptId: z.string().trim().max(30).default(""),
});

/** QR platba s vybranou částkou. Nic neukládá: převod se k daru přiřadí až podle výpisu z účtu. */
async function bankQr(slug: string, currency: string, amount: number): Promise<DonateState> {
  if (currency !== "CZK") return { error: "payment" };
  if (!allow(`qr:${clientIp(await headers())}`, 30, 60_000)) return { error: "tooMany" };
  try {
    const project = await db.project(slug);
    if (project?.status !== "active") return { error: "campaign" };
    const bank = await bankTransfer(project.title.cs!, project.variableSymbol, amount);
    return bank ? { bank } : { error: "payment" };
  } catch (e) {
    console.error("QR platbu se nepodařilo připravit", e);
    return { error: "payment" };
  }
}

export async function startDonation(_: DonateState, data: FormData): Promise<DonateState> {
  const parsed = Form.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: "payment" };
  const f = parsed.data;

  const amount = parseAmount(f.custom.trim() || f.preset, f.currency);
  if (amount === null) return { error: "amount" };
  if (f.method === "qr") return bankQr(f.slug, f.currency, amount);
  if (!z.email().safeParse(f.email).success) return { error: "email" };
  if (f.receipt && (!f.receiptName || !f.receiptAddress)) return { error: "receipt" };

  // Brání zahlcení databáze a Stripe nezaplacenými dary: limit na adresu i na e-mail.
  const ip = clientIp(await headers());
  if (!allow(`donate:${ip}`, 10, 60_000) || !allow(`donate-mail:${f.email.toLowerCase()}`, 10, 10 * 60_000)) {
    return { error: "tooMany" };
  }

  let url: string;
  try {
    const project = await db.project(f.slug);
    if (project?.status !== "active") return { error: "campaign" };
    const { id } = await db.createDonation({
      slug: f.slug,
      email: f.email,
      name: f.name,
      locale: f.locale,
      amount,
      currency: f.currency,
      provider: isDemo ? "demo" : "stripe",
      anonymous: Boolean(f.anonymous),
      consent: Boolean(f.consent),
      receipt: f.receipt ? { name: f.receiptName, address: f.receiptAddress, id: f.receiptId } : null,
    });
    url = await createCheckout({
      donationId: id,
      slug: f.slug,
      title: pickText(project.title, f.locale).text,
      amount,
      currency: f.currency,
      email: f.email,
      locale: f.locale,
    });
  } catch (e) {
    console.error("Platbu se nepodařilo připravit", e);
    return { error: "payment" };
  }
  redirect(url);
}

/** Zkušební platební stránka. Mimo demo režim nedělá nic. */
export async function finishDemoPayment(data: FormData) {
  if (!isDemo) throw new Error("Jen v testovací verzi");
  const id = z.uuid().parse(data.get("id"));
  const raw = String(data.get("locale"));
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const donation = await db.donation(id);
  if (!donation) throw new Error("Dar neexistuje");
  if (data.get("result") !== "paid") {
    redirect(getPathname({ locale, href: { pathname: "/sbirky/[slug]", params: { slug: donation.project.slug } } }));
  }
  const rate = (await db.rate())!.eurCzk;
  await completeDonation(id, `demo_${id}`, donation.currency === "EUR" ? Math.round(donation.amount * rate) : donation.amount);
  redirect(getPathname({ locale, href: { pathname: "/dekujeme", query: { d: id } } }));
}

// ---------------------------------------------------------------- e-shop

export type OrderState = { error?: "invalid" | "terms" | "unavailable" | "payment" | "tooMany" | "point"; field?: string };

const OrderForm = z.object({
  locale: z.enum(routing.locales),
  items: z.array(z.object({ slug: z.string().regex(/^[a-z0-9-]{1,100}$/), size: z.string().max(10).nullable(), qty: z.number().int().min(1).max(20) })).min(1).max(30),
  name: z.string().trim().min(3).max(100),
  email: z.email().max(200),
  phone: z.string().trim().regex(/^\+?[\d ]{9,20}$/),
  shipping: z.enum(["point", "home"]),
  pointId: z.string().trim().max(20).default(""),
  pointName: z.string().trim().max(200).default(""),
  pointAddress: z.string().trim().max(300).default(""),
  street: z.string().trim().max(150).default(""),
  city: z.string().trim().max(100).default(""),
  zip: z.string().trim().max(10).default(""),
  note: z.string().trim().max(500).default(""),
  terms: z.string().optional(),
  consent: z.string().optional(),
});

export async function startOrder(_: OrderState, data: FormData): Promise<OrderState> {
  let items: unknown;
  try {
    items = JSON.parse(String(data.get("items") ?? "[]"));
  } catch {
    return { error: "unavailable" };
  }
  const parsed = OrderForm.safeParse({ ...Object.fromEntries(data), items });
  if (!parsed.success) return { error: "invalid", field: String(parsed.error.issues[0].path[0]) };
  const f = parsed.data;
  if (!f.terms) return { error: "terms" };
  if (f.shipping === "point" && !/^\d{1,12}$/.test(f.pointId)) return { error: "point" };
  if (f.shipping === "home" && (!f.street || !f.city || !/^\d{3} ?\d{2}$/.test(f.zip))) return { error: "invalid", field: !f.street ? "street" : !f.city ? "city" : "zip" };

  const ip = clientIp(await headers());
  if (!allow(`order:${ip}`, 8, 60_000) || !allow(`order-mail:${f.email.toLowerCase()}`, 8, 10 * 60_000)) return { error: "tooMany" };

  let url: string;
  try {
    const order = await db.createOrder({
      items: f.items, name: f.name, email: f.email, phone: f.phone.replace(/\s/g, ""), locale: f.locale, shipping: f.shipping,
      point: f.shipping === "point" ? { id: f.pointId, name: f.pointName, address: f.pointAddress } : null,
      address: f.shipping === "home" ? { street: f.street, city: f.city, zip: f.zip.replace(/\s/g, "") } : null,
      note: f.note, consent: Boolean(f.consent), provider: isDemo ? "demo" : "stripe",
    });
    const messages = (await import(`../../../messages/${f.locale}.json`)).default as { shop: Record<string, string> };
    url = await createOrderCheckout(order, `${messages.shop.shipping}: ${f.shipping === "point" ? messages.shop.point : messages.shop.home}`);
  } catch (e) {
    const message = String(e);
    if (/product_unavailable|size_unavailable|order_empty|bad_quantity/.test(message)) return { error: "unavailable" };
    console.error("Objednávku se nepodařilo připravit", e);
    return { error: "payment" };
  }
  redirect(url);
}

/** Zkušební platba objednávky. Mimo demo režim nedělá nic. */
export async function finishDemoOrder(data: FormData) {
  if (!isDemo) throw new Error("Jen v testovací verzi");
  const id = z.uuid().parse(data.get("id"));
  const order = await db.order(id);
  if (!order) throw new Error("Objednávka neexistuje");
  if (data.get("result") !== "paid") redirect(getPathname({ locale: order.locale, href: "/kosik" }));
  await completeOrder(id, `demo_${id}`, order.total);
  redirect(getPathname({ locale: order.locale, href: { pathname: "/objednavka", query: { o: id } } }));
}
