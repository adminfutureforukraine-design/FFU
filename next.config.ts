import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { staticSecurityHeaders } from "./src/lib/security-headers";

const demo = process.env.APP_MODE === "demo";
const live = process.env.SITE_LIVE === "true" && !demo;
const https = (process.env.SITE_URL ?? "").startsWith("https://");

const config: NextConfig = {
  poweredByHeader: false,
  // Fotky v administraci (nejvýš 2,5 MB). V demo režimu putují přímo v datech sbírky jako text, proto víc.
  experimental: { serverActions: { bodySizeLimit: demo ? "5mb" : "3mb" } },
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/**": ["./supabase/**/*.sql", "./src/lib/db/*.sql", "./src/assets/noto-sans-bold.woff", "./public/logo-white.png"],
  },
  // Zdrojové mapy by v prohlížeči ukázaly celý zdrojový kód.
  productionBrowserSourceMaps: false,
  async headers() {
    return [{ source: "/:path*", headers: staticSecurityHeaders({ https, live }) }];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(config);
