"use server";

import { hasLocale } from "next-intl";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPathname, routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { parseAmount, pickText } from "@/lib/money";
import { completeDonation, createCheckout } from "@/lib/payments";
import { clientIp } from "@/lib/client-ip";
import { allow } from "@/lib/rate-limit";

export type DonateState = { error?: "amount" | "email" | "receipt" | "tooMany" | "payment" | "campaign" };

const Form = z.object({
  slug: z.string().max(100).regex(/^[a-z0-9-]*$/),
  locale: z.enum(routing.locales),
  currency: z.enum(["CZK", "EUR"]),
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

export async function startDonation(_: DonateState, data: FormData): Promise<DonateState> {
  const parsed = Form.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: "payment" };
  const f = parsed.data;

  const amount = parseAmount(f.custom.trim() || f.preset, f.currency);
  if (amount === null) return { error: "amount" };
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
