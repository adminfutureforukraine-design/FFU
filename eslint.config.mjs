import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  ...coreWebVitals,
  ...typescript,
  // Fotky zmenšuje administrace už při nahrání.
  { rules: { "@next/next/no-img-element": "off" } },
  { ignores: [".next/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] },
];
export default config;
