import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { authCookieOptions } from "./lib/auth-cookies";
import { contentSecurityPolicy } from "./lib/security-headers";

const intl = createMiddleware(routing);
const https = (process.env.SITE_URL ?? "").startsWith("https://");
const dev = process.env.NODE_ENV !== "production";

export default async function proxy(incoming: NextRequest) {
  // Nový nonce pro každý požadavek. Next.js ho přečte z hlavičky CSP a přidá ke svým skriptům.
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
  const csp = contentSecurityPolicy(nonce, { dev, https });
  const headers = new Headers(incoming.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const request = new NextRequest(incoming, { headers });

  const response = request.nextUrl.pathname.startsWith("/admin") ? await admin(request) : intl(request);
  response.headers.set("Content-Security-Policy", csp);
  // Stránky se zobrazují podle přihlášení a voleb návštěvníka, sdílené cache je ukládat nesmí.
  if (request.nextUrl.pathname.startsWith("/admin")) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** Jen prodlužuje přihlášení. Oprávnění kontroluje každá stránka a akce v administraci sama. */
async function admin(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (process.env.APP_MODE === "demo" || !url || !key) return response;
  const supabase = createServerClient(url, key, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, { ...options, ...authCookieOptions }));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = { matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"] };
