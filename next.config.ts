import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const live = process.env.SITE_LIVE === "true" && process.env.APP_MODE !== "demo";

const config: NextConfig = {
  poweredByHeader: false,
  // Fotky v administraci. V demo režimu putují přímo v datech sbírky.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/**": ["./supabase/**/*.sql", "./src/lib/db/*.sql", "./node_modules/@fontsource/inter/files/inter-*-700-normal.woff"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...(live ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        ],
      },
    ];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(config);
