/**
 * Where the EDUVORA backend (backend/, Express + Gemini + Supabase) runs.
 * Set NEXT_PUBLIC_API_URL in .env.local (see .env.example), e.g. http://localhost:4000.
 *
 *  - set     → real data: uploads are analyzed by the backend, courses and lessons come from it.
 *  - missing → demo mode: read-only sample data with a visible "Sample data" label.
 *
 * NEXT_PUBLIC_ values are inlined at build time, so restart `npm run dev` after changing it.
 */
export const apiBaseUrl: string | null = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || null;

export const apiConfigured = apiBaseUrl !== null;

/** Backend error codes (see backend/README.md → Errors). */
export const apiErrorCodes = [
  "no_file",
  "not_pdf",
  "invalid_pdf",
  "file_too_large",
  "no_text_found",
  "ai_busy",
  "not_found",
  "internal",
] as const;
export type ApiErrorCode = (typeof apiErrorCodes)[number];
