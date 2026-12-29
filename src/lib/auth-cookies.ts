import { siteUrl } from "./env";

/**
 * Přihlášení do administrace řeší jen server, prohlížeč k cookie nepotřebuje přístup.
 * httpOnly: případný skript podstrčený do stránky session neukradne.
 * sameSite strict: cookie se nepošle s požadavkem z cizího webu.
 */
export const authCookieOptions = {
  httpOnly: true,
  secure: siteUrl.startsWith("https://"),
  sameSite: "strict" as const,
  path: "/",
};
