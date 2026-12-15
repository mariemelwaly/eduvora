import "server-only";
import { getLearningContext } from "@/features/context";
import { getLearningState, getStoredCourse } from "@/lib/store/workspaceStore";
import type { Chapter, Concept, ConceptProgress, Course, ID, PublicLesson } from "@/types/domain";

export type LessonView = {
  course: Course;
  chapter: Chapter;
  concept: Concept;
  lesson: PublicLesson;
  progress: ConceptProgress | null;
  /** Latest answer per question, so a revisited quiz shows where the learner stands. */
  answered: Record<ID, boolean>;
  /** Neighbours in path order. */
  previous: Concept | null;
  next: Concept | null;
  position: { index: number; total: number };
};

/** Everything the lesson page needs. null → 404 (unknown, foreign, sample or unfinished course). */
export async function getLessonView(courseId: ID, conceptId: ID): Promise<LessonView | null> {
  const { session, source } = await getLearningContext();
  if (session.kind !== "demo" || !session.workspaceId) return null;

  const stored = await getStoredCourse(session.workspaceId, courseId);
  if (!stored || stored.course.status !== "ready") return null;
  const lesson = stored.lessons[conceptId];
  if (!lesson) return null;

  const course = (await source.getCourse(courseId)) ?? stored.course;
  const path = course.chapters.flatMap((ch) => ch.concepts);
  const index = path.findIndex((c) => c.id === conceptId);
  if (index === -1) return null;
  const concept = path[index];
  const chapter = course.chapters.find((ch) => ch.id === concept.chapterId)!;

  const learning = await getLearningState(session.workspaceId);
  return {
    course,
    chapter,
    concept,
    lesson: toPublic(lesson),
    progress: learning.progress.find((p) => p.courseId === courseId && p.conceptId === conceptId) ?? null,
    answered: learning.answers[`${courseId}/${conceptId}`] ?? {},
    previous: path[index - 1] ?? null,
    next: path[index + 1] ?? null,
    position: { index: index + 1, total: path.length },
  };
}

/** Strips answers and explanations: the browser only learns them after answering. */
function toPublic(lesson: PublicLesson & { quiz: Array<{ answerIndex?: number; explanation?: string }> }): PublicLesson {
  return {
    ...lesson,
    quiz: lesson.quiz.map(({ id, prompt, choices }) => ({ id, prompt, choices })),
  };
}
