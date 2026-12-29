/**
 * Ochranné hlavičky pro všechny stránky. Skládá je proxy.ts, protože CSP potřebuje
 * pro každý požadavek nový nonce (Next.js ho pak sám doplní ke svým skriptům).
 */

const supabaseOrigin = () => {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : "";
  } catch {
    return "";
  }
};

export function contentSecurityPolicy(nonce: string, opts: { dev: boolean; https: boolean }) {
  const storage = supabaseOrigin();
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Jen skripty s nonce z tohoto požadavku. Vložený <script> od útočníka se nespustí.
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(opts.dev ? ["'unsafe-eval'"] : [])],
    // Styly vkládá React (šířka ukazatele) a editor, styly samy skript spustit neumí.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...(storage ? [storage] : [])],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...(opts.dev ? ["ws:"] : [])],
    "media-src": ["'self'"],
    // Donio widget a výběr výdejního místa Zásilkovny.
    "frame-src": ["'self'", "https://donio.cz", "https://widget.packeta.com"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    // Po odeslání daru se přechází na platební bránu Stripe.
    "form-action": ["'self'", "https://checkout.stripe.com"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (opts.https) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** Hlavičky bez nonce, platí i pro obrázky, API a statické soubory (next.config.ts). */
export function staticSecurityHeaders(opts: { https: boolean; live: boolean }) {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-site" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
    // HSTS jen na https, jinak by prohlížeč web na http přestal otevírat.
    ...(opts.https ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
    ...(opts.live ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
  ];
}
