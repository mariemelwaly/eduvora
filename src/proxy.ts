import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/**
 * Redirects locale-less URLs (e.g. `/`) to a localized one (`/en`),
 * using the NEXT_LOCALE cookie, then the browser's Accept-Language, then English.
 */
export default createMiddleware(routing);

export const config = {
  // Skip API routes, Next.js internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
