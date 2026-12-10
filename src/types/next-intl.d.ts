import type { Locale } from "@/i18n/routing";
import type common from "../../messages/en/common.json";
import type landing from "../../messages/en/landing.json";

/**
 * English is the source of truth for message keys: `t("…")` calls are type-checked
 * against these files. Run `npm run i18n:check` to verify FR/AR have the same keys.
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: {
      common: typeof common;
      landing: typeof landing;
    };
  }
}
