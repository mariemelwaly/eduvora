import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { DEMO_COOKIE, DEMO_COOKIE_VALUE } from "./constants";

/**
 * Who is looking at the personal space.
 *  - "demo": visitor chose "Continue with Demo Account" — sample data only, nothing saved.
 *  - "user": a real Supabase session (Phase 2b, Member 3). Not implemented yet.
 */
export type Session =
  | { kind: "anonymous" }
  | { kind: "demo" }
  | { kind: "user"; userId: string };

/**
 * Reads the request cookies, so callers must render inside <Suspense> (Cache Components).
 * A real session always wins over the demo flag.
 */
export async function getSession(): Promise<Session> {
  const real = await getRealSession();
  if (real) return real;

  const jar = await cookies();
  if (jar.get(DEMO_COOKIE)?.value === DEMO_COOKIE_VALUE) return { kind: "demo" };

  return { kind: "anonymous" };
}

/** For pages and queries inside /space: sends anonymous visitors to sign-in. */
export async function requireSession(): Promise<Exclude<Session, { kind: "anonymous" }>> {
  const session = await getSession();
  if (session.kind === "anonymous") {
    redirect(`/${await getLocale()}/sign-in`);
  }
  return session;
}

/**
 * TODO(Member 3, Phase 2b): read and verify the Supabase session here
 * (e.g. @supabase/ssr `createServerClient(...).auth.getUser()`).
 * Until then there are no real accounts, so this always returns null.
 */
async function getRealSession(): Promise<{ kind: "user"; userId: string } | null> {
  return null;
}
