import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { absolute, languages } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, products] = await Promise.all([db.projects(), db.products()]);
  const pages: Parameters<typeof languages>[0][] = [
    "/",
    "/sbirky",
    "/uspechy",
    "/obchod",
    ...projects.map((p) => ({ pathname: "/sbirky/[slug]" as const, params: { slug: p.slug } })),
    ...products.map((p) => ({ pathname: "/obchod/[slug]" as const, params: { slug: p.slug } })),
  ];
  return pages.flatMap((href) => routing.locales.map((l) => ({ url: absolute(l, href), alternates: { languages: languages(href) } })));
}
