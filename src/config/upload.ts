/**
 * Upload rules — the ONLY place these values live.
 * UI copy, validation and (later) the backend all read from here.
 *
 * ✅ CONFIRMED: 10 MB matches the backend (multer limit in backend/src/middleware/upload.ts)
 * and the Supabase Storage bucket limit (backend/supabase/schema.sql). Change all three together.
 */
export const uploadRules = {
  maxFileSizeMB: 10,
  acceptedMimeTypes: ["application/pdf"],
  acceptedExtensions: [".pdf"],
} as const;

export const maxFileSizeBytes = uploadRules.maxFileSizeMB * 1024 * 1024;

/**
 * Whether "Analyze course" can be used. Stays false until the real upload & processing
 * backend exists (Phase 2b). Never flip this to fake processing.
 */
export const analysisAvailable = false;
