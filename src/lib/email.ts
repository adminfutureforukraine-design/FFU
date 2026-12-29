import "server-only";
import { createTranslator } from "next-intl";
import { getPathname } from "@/i18n/routing";
import { BRAND } from "./brand";
import type { Order, PaidDonation } from "./db/types";
import { isDemo, requireEnv, siteUrl } from "./env";
import { formatMoney, pickText } from "./money";

export type Email = { to: string; subject: string; html: string; text: string };

const box = globalThis as unknown as { __outbox?: (Email & { at: string })[] };
/** Testovací schránka: v demo režimu se e-maily neodesílají, jen se sem uloží. */
export const outbox = () => box.__outbox ?? [];

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function donationEmail(d: PaidDonation): Promise<Email> {
  const messages = (await import(`../../messages/${d.locale}.json`)).default;
  const t = createTranslator({ locale: d.locale, messages, namespace: "email" });
  const title = pickText(d.projectTitle, d.locale).text;
  const amount = formatMoney(d.amount, d.currency, d.locale);
  const link = siteUrl + getPathname({ locale: d.locale, href: { pathname: "/sbirky/[slug]", params: { slug: d.slug } } });
  const lines = [
    d.name ? t("helloName", { name: d.name }) : t("hello"),
    d.donationCount > 1 ? t("repeat", { amount, title, count: String(d.donationCount) }) : t("first", { amount, title }),
    ...(d.wantsReceipt ? [t("receipt")] : []),
  ];
  const ref = t("ref", { id: d.id.slice(0, 8) });
  const p = (inner: string) => `<p style="margin:0 0 16px">${inner}</p>`;
  return {
    to: d.email,
    subject: t("subject", { title }),
    text: [...lines, `${t("progress")} ${link}`, ref, t("sign")].join("\n\n"),
    html: `<!doctype html><html lang="${d.locale}"><body style="margin:0;padding:24px;font:16px/1.6 Arial,sans-serif;color:${BRAND.body};background:${BRAND.soft}"><div style="max-width:560px;margin:0 auto;background:#fff"><div style="background:${BRAND.ink};border-bottom:6px solid ${BRAND.accent};padding:28px;color:#fff"><div style="font-size:15px;font-weight:bold">Future for Ukraine</div><div style="margin-top:10px;font-size:28px;line-height:1.2;font-weight:bold">${esc(t("heading"))}</div></div><div style="padding:28px">${lines
      .map((l) => p(esc(l)))
      .join("")}${p(`${esc(t("progress"))}<br><a href="${esc(link)}" style="color:${BRAND.blue};font-weight:bold">${esc(title)}</a>`)}<p style="margin:0;font-size:14px;color:${BRAND.muted}">${esc(ref)}<br>${esc(t("sign"))}</p></div></div></body></html>`,
  };
}

const shell = (locale: string, heading: string, inner: string) =>
  `<!doctype html><html lang="${locale}"><body style="margin:0;padding:24px;font:16px/1.6 Arial,sans-serif;color:${BRAND.body};background:${BRAND.soft}"><div style="max-width:560px;margin:0 auto;background:#fff"><div style="background:${BRAND.ink};border-bottom:6px solid ${BRAND.accent};padding:28px;color:#fff"><div style="font-size:15px;font-weight:bold">Future for Ukraine</div><div style="margin-top:10px;font-size:26px;line-height:1.2;font-weight:bold">${esc(heading)}</div></div><div style="padding:28px">${inner}</div></div></body></html>`;

const deliveryText = (o: Order) =>
  o.shipping === "point" && o.point ? `Zásilkovna: ${o.point.name}, ${o.point.address}` : o.address ? `${o.address.street}, ${o.address.zip} ${o.address.city}` : "";

/** Potvrzení objednávky zákazníkovi v jeho jazyce. */
export async function orderEmail(o: Order): Promise<Email> {
  const messages = (await import(`../../messages/${o.locale}.json`)).default;
  const t = createTranslator({ locale: o.locale, messages, namespace: "orderEmail" });
  const money = (n: number) => formatMoney(n, "CZK", o.locale);
  const lines = o.items.map((i) => `${i.qty}× ${pickText(i.title, o.locale).text}${i.size ? ` (${i.size.toUpperCase()})` : ""} – ${money(i.price * i.qty)}`);
  const number = String(o.number);
  const p = (inner: string) => `<p style="margin:0 0 16px">${inner}</p>`;
  const hello = o.name ? t("helloName", { name: o.name.split(" ")[0] }) : t("hello");
  return {
    to: o.email,
    subject: t("subject", { number }),
    text: [hello, t("text", { number }), t("items"), ...lines, `${t("shipping")}: ${money(o.shippingCzk)}`, `${t("total")}: ${money(o.total)}`,
      `${t("delivery")} ${deliveryText(o)}`, t("next"), t("sign")].join("\n"),
    html: shell(o.locale, t("subject", { number }),
      p(esc(hello)) + p(esc(t("text", { number }))) +
      `<p style="margin:0 0 6px;font-weight:bold">${esc(t("items"))}</p><table style="width:100%;border-collapse:collapse;margin:0 0 16px;font-size:15px">${lines
        .map((l) => `<tr><td style="padding:6px 0;border-bottom:1px solid #e5ecef">${esc(l)}</td></tr>`).join("")}<tr><td style="padding:6px 0">${esc(t("shipping"))}: ${esc(money(o.shippingCzk))}</td></tr><tr><td style="padding:6px 0;font-weight:bold">${esc(t("total"))}: ${esc(money(o.total))}</td></tr></table>` +
      p(`<strong>${esc(t("delivery"))}</strong> ${esc(deliveryText(o))}`) + p(esc(t("next"))) +
      `<p style="margin:0;font-size:14px;color:${BRAND.muted}">${esc(t("sign"))}</p>`),
  };
}

/** Upozornění fondu na novou zaplacenou objednávku (česky). */
export function fundOrderEmail(o: Order, to: string): Email {
  const lines = o.items.map((i) => `${i.qty}× ${i.title.cs ?? i.slug}${i.size ? ` (${i.size.toUpperCase()})` : ""}`);
  const link = `${siteUrl}/admin/objednavky/${o.id}`;
  const facts = [`Zákazník: ${o.name}, ${o.email}, ${o.phone}`, `Doručení: ${deliveryText(o)}`, ...(o.note ? [`Poznámka: ${o.note}`] : []),
    `Celkem: ${formatMoney(o.total, "CZK", "cs")}`];
  return {
    to,
    subject: `Nová objednávka č. ${o.number}`,
    text: [`Nová zaplacená objednávka č. ${o.number}.`, ...lines, ...facts, link].join("\n"),
    html: shell("cs", `Nová objednávka č. ${o.number}`, `<p style="margin:0 0 16px">${lines.map(esc).join("<br>")}</p><p style="margin:0 0 16px">${facts.map(esc).join("<br>")}</p><p style="margin:0"><a href="${esc(link)}" style="color:${BRAND.blue};font-weight:bold">Otevřít v administraci</a></p>`),
  };
}

/** idempotencyKey: Resend stejný e-mail nepošle podruhé, ani když se volání zopakuje. */
export async function sendEmail(mail: Email, idempotencyKey: string) {
  if (isDemo) {
    box.__outbox = [{ ...mail, at: new Date().toISOString() }, ...outbox()].slice(0, 50);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireEnv("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ from: requireEnv("EMAIL_FROM"), ...mail }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
}
