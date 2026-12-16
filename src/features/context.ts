import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { getDataSource } from "@/data";
import type { Locale } from "@/i18n/routing";
import { requireSession } from "./session/session";

/**
 * Session + locale + data source for the current request, resolved once per render.
 * Reads cookies → only call from components rendered inside <Suspense>.
 */
export const getLearningContext = cache(async () => {
  const session = await requireSession();
  const locale = (await getLocale()) as Locale;
  const source = getDataSource(session, locale);
  // "Demo" = sample data is shown (labels, banner). With the backend configured, data is real.
  return { session, locale, source, isDemo: source.kind === "demo" };
});
