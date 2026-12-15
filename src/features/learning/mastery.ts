import type { MasteryStatus } from "@/types/domain";

/**
 * Mastery rules (MVP, adaptive engine v0). Based on the LATEST answer to each quiz question:
 *  - mastered:      every question answered, ≥ 80 % correct
 *  - needs_review:  every question answered, < 50 % correct
 *  - in_progress:   anything in between, or not all questions answered yet
 * Pure functions so they can be unit-tested and reused by a real backend.
 */
export const MASTERED_AT = 80;
export const REVIEW_BELOW = 50;

export function computeMastery(latest: Record<string, boolean>, questionCount: number) {
  const answered = Object.keys(latest).length;
  const correct = Object.values(latest).filter(Boolean).length;
  const masteryPercent = questionCount === 0 ? 0 : Math.round((correct / questionCount) * 100);
  let status: MasteryStatus = "in_progress";
  if (answered >= questionCount && questionCount > 0) {
    if (masteryPercent >= MASTERED_AT) status = "mastered";
    else if (masteryPercent < REVIEW_BELOW) status = "needs_review";
  }
  return { masteryPercent, status, answered, correct };
}
