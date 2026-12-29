/**
 * demo = ukázková data v paměti, žádné účty ani klíče.
 * Mimo demo web vyžaduje Supabase, aby se testovací režim nezapnul omylem na ostrém webu.
 */
export const isDemo = process.env.APP_MODE === "demo";

/** Web se smí indexovat a brát skutečné platby jen s výslovným SITE_LIVE=true. */
export const isLive = process.env.SITE_LIVE === "true" && !isDemo;

export const siteUrl = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Chybí proměnná prostředí ${name}. Viz .env.example.`);
  return value;
}
