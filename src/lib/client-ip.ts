/**
 * Skutečná IP návštěvníka pro limity pokusů.
 *
 * Hlavičky jako cf-connecting-ip nebo první položku x-forwarded-for si může poslat kdokoli,
 * takže se jim věří jen tehdy, když je nastaví proxy před webem:
 * - TRUST_CLOUDFLARE=true: web je dostupný jen přes Cloudflare, platí cf-connecting-ip,
 * - jinak (Coolify / Traefik): x-real-ip nebo poslední položka x-forwarded-for, kterou přidala proxy.
 */
export function clientIp(h: Pick<Headers, "get">): string {
  if (process.env.TRUST_CLOUDFLARE === "true") {
    const cf = h.get("cf-connecting-ip")?.trim();
    if (cf) return cf;
  }
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const chain = h.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return chain?.length ? chain[chain.length - 1] : "local";
}
