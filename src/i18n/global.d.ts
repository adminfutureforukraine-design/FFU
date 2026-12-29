import type messages from "../../messages/cs.json";
import type { Locale } from "@/lib/db/types";

declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
