const hits = new Map<string, number[]>();

/**
 * Jednoduchý limit v paměti jedné instance. Na ostrém webu ho doplní pravidlo přímo na Cloudflare.
 */
export function allow(key: string, max = 10, windowMs = 60_000, now = Date.now()) {
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  hits.set(key, [...recent, now]);
  return true;
}
