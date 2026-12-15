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

/**
 * Demo workspace cookie (MVP, no accounts yet): a random id that scopes the courses a demo visitor
 * uploads and the progress they make. It is a storage key, not an identity — anyone with the cookie
 * sees that workspace, so it must never unlock anything but the visitor's own uploaded demo courses.
 */
export const WORKSPACE_COOKIE = "eduvora_ws";
export const WORKSPACE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
