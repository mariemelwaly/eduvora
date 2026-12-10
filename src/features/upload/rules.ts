import { maxFileSizeBytes, uploadRules } from "@/config/upload";

/** Shared by the browser (instant feedback) and, later, the upload API (authoritative check). */
export type FileProblem = "not_pdf" | "too_large" | "empty";

export function validateCourseFile(file: { name: string; type: string; size: number }): FileProblem | null {
  const name = file.name.toLowerCase();
  const typeOk = (uploadRules.acceptedMimeTypes as readonly string[]).includes(file.type);
  const extOk = uploadRules.acceptedExtensions.some((ext) => name.endsWith(ext));
  if (!typeOk && !extOk) return "not_pdf";
  if (file.size === 0) return "empty";
  if (file.size > maxFileSizeBytes) return "too_large";
  return null;
}

/** "photosynthesis-ch3_final.pdf" → "photosynthesis ch3 final" — a starting point for the course title. */
export function titleFromFileName(fileName: string) {
  return fileName
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
