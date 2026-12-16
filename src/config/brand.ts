/**
 * Brand configuration — the single place to rename or re-brand the product.
 *
 * The product name is a proper noun and is intentionally NOT translated:
 * it stays in Latin letters in every locale (including Arabic).
 * Translatable brand copy (tagline, descriptions) lives in `messages/<locale>/common.json`.
 */
export const brand = {
  name: "EDUVORA",
  team: "THRYNX",
  event: "Ryze Hacks 2026",
  /** Static copyright year (a string so ICU doesn't format it as "2,026"). */
  year: "2026",
} as const;

/** Internal routes used by calls-to-action. Keep them here so pages can move without hunting links. */
export const routes = {
  home: "/",
  /** "Start Exploring" → sign-up (approved Phase 2a decision). */
  start: "/sign-up",
  signIn: "/sign-in",
  signUp: "/sign-up",
  space: {
    overview: "/space",
    courses: "/space/courses",
    course: (id: string) => `/space/courses/${encodeURIComponent(id)}`,
    /** The 3D Learning World of a course (focus mode), optionally opened on one concept's station. */
    world: (courseId: string, stationId?: string) =>
      `/space/courses/${encodeURIComponent(courseId)}/world${stationId ? `?station=${encodeURIComponent(stationId)}` : ""}`,
    /** One concept's lesson + quiz (focus mode). */
    lesson: (courseId: string, conceptId: string) =>
      `/space/courses/${encodeURIComponent(courseId)}/learn/${encodeURIComponent(conceptId)}`,
    upload: "/space/upload",
    progress: "/space/progress",
    settings: "/space/settings",
  },
} as const;
