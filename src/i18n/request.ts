import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing, type Locale } from "./routing";

/**
 * Message namespaces. Each namespace is one JSON file per locale:
 * `messages/<locale>/<namespace>.json`. Add a namespace here when you add a file.
 */
export const namespaces = [
  "common",
  "landing",
  "auth",
  "space",
  "overview",
  "courses",
  "upload",
  "progress",
  "settings",
  "lesson",
] as const;
export type Namespace = (typeof namespaces)[number];

async function loadMessages(locale: Locale) {
  const entries = await Promise.all(
    namespaces.map(async (ns) => {
      const mod = await import(`../../messages/${locale}/${ns}.json`);
      return [ns, mod.default] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/**
 * The locale comes from the `[locale]` root segment via `next/root-params`,
 * which keeps every page statically prerenderable under Cache Components.
 */
export default getRequestConfig(async () => {
  const candidate = await rootLocale();
  if (!hasLocale(routing.locales, candidate)) notFound();

  return {
    locale: candidate,
    timeZone: "UTC",
    messages: await loadMessages(candidate),
    // Shared formats: use `format.dateTime(date, "short")` everywhere for consistency.
    // Latin digits in every locale, matching page references like "ص. 14".
    formats: {
      dateTime: {
        short: { day: "numeric", month: "short", year: "numeric", numberingSystem: "latn" },
      },
    },
  };
});
