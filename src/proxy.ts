import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, DEMO_COOKIE_VALUE } from "./features/session/constants";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

const localeGroup = routing.locales.join("|");
const SPACE_PATH = new RegExp(`^/(${localeGroup})/space(?:/|$)`);
const LANDING_PATH = new RegExp(`^/(${localeGroup})/?$`);

/**
 * TODO(Member 3, Phase 2b): detect a real Supabase session here (cookie presence + refresh via
 * @supabase/ssr). This is an OPTIMISTIC check for redirects only; real protection is the
 * server-side session check plus Supabase Row-Level Security.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- `request` is the input Member 3's check will use.
function hasRealSession(request: NextRequest): boolean {
  return false;
}

function hasDemoSession(request: NextRequest): boolean {
  return request.cookies.get(DEMO_COOKIE)?.value === DEMO_COOKIE_VALUE;
}

/**
 * 1. Locale routing (next-intl): `/` → `/en`, cookie / Accept-Language detection.
 * 2. `/[locale]/space/*` without a real or demo session → `/[locale]/sign-in`.
 * 3. A real signed-in user opening the landing page → `/[locale]/space`.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const space = pathname.match(SPACE_PATH);
  if (space && !hasRealSession(request) && !hasDemoSession(request)) {
    return NextResponse.redirect(new URL(`/${space[1]}/sign-in`, request.url));
  }

  const landing = pathname.match(LANDING_PATH);
  if (landing && hasRealSession(request)) {
    return NextResponse.redirect(new URL(`/${landing[1]}/space`, request.url));
  }

  return intl(request);
}

export const config = {
  // Skip API routes, Next.js internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
