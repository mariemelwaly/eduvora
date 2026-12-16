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
  return { session, locale, source: getDataSource(session, locale), isDemo: session.kind === "demo" };
});
