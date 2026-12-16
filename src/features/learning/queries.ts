import "server-only";
import { getLearningContext } from "@/features/context";
import { getLearningState, getStoredCourse } from "@/lib/store/workspaceStore";
import type { Chapter, Concept, ConceptProgress, Course, ID, Lesson, PublicLesson } from "@/types/domain";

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

/** All stored lessons of a course (uploaded courses in a demo workspace), else null. */
export async function getCourseLessons(courseId: ID): Promise<Record<ID, Lesson> | null> {
  const { session } = await getLearningContext();
  if (session.kind !== "demo" || !session.workspaceId) return null;
  const stored = await getStoredCourse(session.workspaceId, courseId);
  return stored?.course.status === "ready" ? stored.lessons : null;
}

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
    lesson: toPublic(lesson, concept),
    progress: learning.progress.find((p) => p.courseId === courseId && p.conceptId === conceptId) ?? null,
    answered: learning.answers[`${courseId}/${conceptId}`] ?? {},
    previous: path[index - 1] ?? null,
    next: path[index + 1] ?? null,
    position: { index: index + 1, total: path.length },
  };
}

/**
 * What the browser receives. Strips quiz answers/explanations (they arrive only after answering),
 * and upgrades lessons stored before content model v2 so old courses keep working:
 * big idea = first sentence of the explanation, key points become a step-through activity,
 * the old explanation stays available on demand.
 */
function toPublic(lesson: Lesson, concept: Concept): PublicLesson {
  const quiz = lesson.quiz.map(({ id, prompt, choices }) => ({ id, prompt, choices }));
  // v2 lessons may have no activity: grounding removes one it can't verify (the lesson skips that step).
  if (lesson.version === 2 && lesson.bigIdea) {
    return {
      conceptId: lesson.conceptId,
      activityKind: lesson.activityKind,
      bigIdea: lesson.bigIdea,
      activity: lesson.activity ?? null,
      keyPoints: lesson.keyPoints,
      explanation: lesson.explanation,
      source: lesson.source && lesson.source.excerpt ? lesson.source : null,
      quiz,
      verification: lesson.verification ?? null,
    };
  }
  const firstSentence = lesson.explanation.split(/(?<=[.!?؟])\s+/)[0] ?? concept.summary;
  return {
    conceptId: lesson.conceptId,
    activityKind: lesson.activityKind,
    bigIdea: firstSentence.length <= 160 ? firstSentence : concept.summary,
    activity: lesson.keyPoints.length > 0 ? { kind: "steps", steps: lesson.keyPoints, orderable: false } : null,
    keyPoints: [],
    explanation: lesson.explanation,
    source: null,
    quiz,
    verification: null,
  };
}
