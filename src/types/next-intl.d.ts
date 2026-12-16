import type { Locale } from "@/i18n/routing";
import type auth from "../../messages/en/auth.json";
import type common from "../../messages/en/common.json";
import type courses from "../../messages/en/courses.json";
import type landing from "../../messages/en/landing.json";
import type lesson from "../../messages/en/lesson.json";
import type overview from "../../messages/en/overview.json";
import type progress from "../../messages/en/progress.json";
import type settings from "../../messages/en/settings.json";
import type space from "../../messages/en/space.json";
import type upload from "../../messages/en/upload.json";

/**
 * English is the source of truth for message keys: `t("…")` calls are type-checked
 * against these files. Run `npm run i18n:check` to verify FR/AR have the same keys.
 * Adding a namespace: create messages/<locale>/<ns>.json ×3, add it here and in src/i18n/request.ts.
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: {
      common: typeof common;
      landing: typeof landing;
      auth: typeof auth;
      space: typeof space;
      overview: typeof overview;
      courses: typeof courses;
      upload: typeof upload;
      progress: typeof progress;
      settings: typeof settings;
      lesson: typeof lesson;
    };
  }
}
