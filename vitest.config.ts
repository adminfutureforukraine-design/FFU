import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/unit/empty.ts"),
    },
  },
  test: { server: { deps: { inline: ["next-intl"] } }, include: ["tests/unit/**/*.test.ts"], env: { APP_MODE: "demo" }, testTimeout: 30_000, hookTimeout: 30_000 },
});
