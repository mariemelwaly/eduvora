import type { Chapter, ID, Lesson } from "@/types/domain";
import type { ChapterText } from "./design";

/** The grounded text the world designer reads: titles, summaries, and (when known) PDF passages, key points and card terms. */
export function courseText(chapters: Chapter[], lessons: Record<ID, Lesson> | null): ChapterText[] {
  return chapters.map((ch) => ({
    id: ch.id,
    title: ch.title,
    concepts: ch.concepts.map((c) => {
      const lesson = lessons?.[c.id];
      const activity = lesson?.activity;
      return {
        id: c.id,
        title: c.title,
        summary: c.summary,
        type: c.type,
        extra: lesson ? [lesson.bigIdea ?? "", ...lesson.keyPoints, lesson.source?.excerpt ?? ""].filter(Boolean) : [],
        terms: activity?.kind === "cards" ? activity.cards.map((card) => card.term) : [],
      };
    }),
  }));
}
