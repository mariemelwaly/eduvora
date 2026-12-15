/**
 * Upload rules — the ONLY place these values live.
 * UI copy, validation and (later) the backend all read from here.
 *
 * ⚠️ PROVISIONAL: 25 MB is a UI-side limit. Member 3 must confirm the real backend /
 * Supabase Storage limit before Phase 2b integration (see docs/CONTRACTS.md).
 */
export const uploadRules = {
  maxFileSizeMB: 25,
  acceptedMimeTypes: ["application/pdf"],
  acceptedExtensions: [".pdf"],
} as const;

export const maxFileSizeBytes = uploadRules.maxFileSizeMB * 1024 * 1024;

/**
 * Whether "Analyze course" can be used. On since the upload API (/api/courses) and the analysis
 * pipeline exist. Never use it to fake processing.
 */
export const analysisAvailable = true;
