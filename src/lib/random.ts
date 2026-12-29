/** Náhodný výběr `count` položek (pořadí se mění při každém načtení stránky). */
export function pickRandom<T>(list: T[], count: number): T[] {
  return list.map((item) => ({ item, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, count).map((x) => x.item);
}
