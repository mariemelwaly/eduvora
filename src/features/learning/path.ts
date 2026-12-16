import type { Chapter, ConceptProgress, ID, MasteryStatus } from "@/types/domain";

/**
 * Learning-path progression (MVP). Pure, so the Learning World, the course page and a future
 * backend all agree:
 *  - completed: every concept of the chapter is mastered
 *  - available: the first chapter; any chapter already started; or a chapter whose previous
 *               chapter has had every concept tried at least once (quiz attempted)
 *  - locked:    anything else
 * Locking guides the path in the world; it never deletes or hides content.
 */
export type ChapterState = "locked" | "available" | "completed";

export function chapterStates(chapters: Chapter[], progressByConcept: Map<ID, ConceptProgress>): ChapterState[] {
  const status = (id: ID): MasteryStatus => progressByConcept.get(id)?.status ?? "not_started";
  // Concepts with no verified quiz can't be tried or mastered: they never block the path.
  const graded = (ch: Chapter) => ch.concepts.filter((c) => c.hasQuiz !== false);
  const tried = (ch: Chapter) => graded(ch).every((c) => status(c.id) !== "not_started");
  const started = (ch: Chapter) => ch.concepts.some((c) => status(c.id) !== "not_started");

  return chapters.map((ch, i) => {
    if (graded(ch).length > 0 && graded(ch).every((c) => status(c.id) === "mastered")) return "completed";
    if (i === 0 || started(ch) || tried(chapters[i - 1])) return "available";
    return "locked";
  });
}
