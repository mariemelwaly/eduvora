import "server-only";
import type { Recommendation } from "@/types/domain";
import { getLearningContext } from "../context";
import { getConceptIndex } from "../courses/queries";

export async function getProgressSummary() {
  const { source } = await getLearningContext();
  return source.getProgressSummary();
}

/** A recommendation resolved to displayable titles and source pages. */
async function resolve(rec: Recommendation | null) {
  if (!rec) return null;
  const { concepts } = await getConceptIndex();
  const concept = concepts.get(rec.conceptId);
  if (!concept) return null;
  const { source } = await getLearningContext();
  const progress = (await source.listConceptProgress(rec.courseId)).find((p) => p.conceptId === rec.conceptId);
  return { ...rec, concept, progress: progress ?? null };
}

export async function getContinueLearning() {
  const { source } = await getLearningContext();
  return resolve(await source.getContinueLearning());
}

export async function getRecommendation() {
  const { source } = await getLearningContext();
  return resolve(await source.getRecommendation());
}

export async function getRecentAttempts(limit = 6) {
  const { source } = await getLearningContext();
  const [attempts, { concepts }] = await Promise.all([source.listRecentAttempts(limit), getConceptIndex()]);
  return attempts.map((a) => ({ ...a, concept: concepts.get(a.conceptId) ?? null }));
}

/** Per-course progress plus concepts grouped by status, for the My Progress page. */
export async function getProgressByCourse() {
  const { source } = await getLearningContext();
  const [courses, progress, { concepts }] = await Promise.all([
    source.listCourses(),
    source.listConceptProgress(),
    getConceptIndex(),
  ]);

  return courses
    .filter((c) => c.status === "ready")
    .map((course) => {
      const items = progress
        .filter((p) => p.courseId === course.id)
        .map((p) => ({ ...p, concept: concepts.get(p.conceptId) ?? null }));
      const percent = items.length
        ? Math.round(items.reduce((sum, p) => sum + p.masteryPercent, 0) / items.length)
        : 0;
      return { course, percent, items };
    });
}

/**
 * Courses and their concepts, for the views that compute progress in the browser
 * (the backend doesn't track progress yet: quiz results live in localStorage).
 */
export async function getLocalProgressCourses() {
  const { concepts, courseTitles } = await getConceptIndex();
  const list = [...concepts.values()];
  return [...courseTitles]
    .map(([id, title]) => ({
      id,
      title,
      concepts: list
        .filter((c) => c.courseId === id)
        .map((c) => ({ id: c.id, title: c.title, summary: c.lesson?.bigIdea || c.summary, hasQuiz: c.quiz.length > 0 })),
    }))
    .filter((c) => c.concepts.length > 0);
}
