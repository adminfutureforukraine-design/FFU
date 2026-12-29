const hits = new Map<string, number[]>();
const MAX_KEYS = 10_000;

/**
 * Jednoduchý limit v paměti jedné instance. Na ostrém webu ho doplní pravidlo přímo na Cloudflare.
 * Při zaplnění se nemaže všechno najednou (to by šlo zneužít k vynulování limitů),
 * ale nejdřív prošlé záznamy a pak ty nejstarší.
 */
export function allow(key: string, max = 10, windowMs = 60_000, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    // Kdo zkouší dál, zůstává na konci fronty a při čištění se nemaže.
    hits.delete(key);
    hits.set(key, recent);
    return false;
  }
  hits.delete(key);
  hits.set(key, [...recent, now]);
  if (hits.size > MAX_KEYS) prune(now, windowMs);
  return true;
}

function prune(now: number, windowMs: number) {
  for (const [k, times] of hits) if (now - times[times.length - 1] >= windowMs) hits.delete(k);
  for (const k of hits.keys()) {
    if (hits.size <= MAX_KEYS * 0.9) break;
    hits.delete(k);
  }
}
