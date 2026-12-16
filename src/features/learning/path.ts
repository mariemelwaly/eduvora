import type { ConceptProgress, ID, MasteryStatus } from "@/types/domain";

/**
 * Learning-path progression (MVP, from the frontend team). Pure, so the Learning World and a
 * future backend agree:
 *  - completed: every concept of the chapter is mastered
 *  - available: the first chapter; any chapter already started; or a chapter whose previous
 *               chapter has had every concept tried at least once (quiz attempted)
 *  - locked:    anything else
 * Locking guides the path in the world; it never deletes or hides content.
 */
export type ChapterState = "locked" | "available" | "completed";

/** Only what the rules need, so the browser can run them with its local quiz results. */
export type PathChapter = { concepts: Array<{ id: ID; hasQuiz: boolean }> };

export function chapterStates(chapters: PathChapter[], progressByConcept: Map<ID, ConceptProgress>): ChapterState[] {
  const status = (id: ID): MasteryStatus => progressByConcept.get(id)?.status ?? "not_started";
  // Concepts without a quiz (e.g. sample data) can't be tried or mastered: they never block the path.
  const graded = (ch: PathChapter) => ch.concepts.filter((c) => c.hasQuiz);
  const tried = (ch: PathChapter) => graded(ch).every((c) => status(c.id) !== "not_started");
  const started = (ch: PathChapter) => ch.concepts.some((c) => status(c.id) !== "not_started");

  return chapters.map((ch, i) => {
    if (graded(ch).length > 0 && graded(ch).every((c) => status(c.id) === "mastered")) return "completed";
    if (i === 0 || started(ch) || tried(chapters[i - 1])) return "available";
    return "locked";
  });
}
