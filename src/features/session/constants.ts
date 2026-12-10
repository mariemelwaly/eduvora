/**
 * Demo-mode cookie. It is a MODE FLAG, not authentication:
 *  - it carries no identity and no secret (value is just "1"),
 *  - it only ever unlocks the read-only demo data source,
 *  - it must never be accepted in place of a real (Supabase) session.
 * Imported by the proxy and by server code — keep this file dependency-free.
 */
export const DEMO_COOKIE = "eduvora_demo";
export const DEMO_COOKIE_VALUE = "1";
/** Demo sessions end after 2 hours (or when the visitor leaves the demo). */
export const DEMO_MAX_AGE_SECONDS = 2 * 60 * 60;
