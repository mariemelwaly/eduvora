"use client";

import { useTranslations } from "next-intl";
import { masteryOf, useCourseResults } from "@/features/learn/localProgress";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import type { MasteryStatus } from "@/types/domain";

/*
 * Course page with the REAL backend: it doesn't track progress yet, so mastery comes from this
 * browser's quiz results (features/learn/localProgress.ts), like the Learning World.
 */

const tone: Record<MasteryStatus, PillTone> = {
  not_started: "neutral",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};
const bar: Record<MasteryStatus, "forest" | "sage" | "butter" | "coral"> = {
  not_started: "forest",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};

/** "2 of 3 mastered" for one chapter. */
export function LocalChapterMastered({ courseId, conceptIds }: { courseId: string; conceptIds: string[] }) {
  const t = useTranslations("courses.detail");
  const results = useCourseResults(courseId);
  const mastered = conceptIds.filter((id) => masteryOf(results[id]).status === "mastered").length;
  return <span>{t("masteredCount", { mastered: String(mastered), total: String(conceptIds.length) })}</span>;
}

/** Status pill + mastery bar of one concept. */
export function LocalConceptMastery({ courseId, conceptId, label }: { courseId: string; conceptId: string; label: string }) {
  const mastery = useTranslations("space.mastery");
  const results = useCourseResults(courseId);
  const { status, percent } = masteryOf(results[conceptId]);
  return (
    <div className="grid content-start gap-2">
      <StatusPill tone={tone[status]}>{mastery(status)}</StatusPill>
      <ProgressBar value={percent} label={label} tone={bar[status]} size="sm" />
    </div>
  );
}
