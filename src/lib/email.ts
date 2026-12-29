import "server-only";
import { createTranslator } from "next-intl";
import { getPathname } from "@/i18n/routing";
import { BRAND } from "./brand";
import type { PaidDonation } from "./db/types";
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
