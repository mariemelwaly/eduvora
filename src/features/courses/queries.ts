import "server-only";
import type { Concept, Course, ID } from "@/types/domain";
import { getLearningContext } from "../context";

export async function getCourses() {
  const { source } = await getLearningContext();
  return source.listCourses();
}

/** Course plus per-concept progress, for the course detail page. null → 404. */
export async function getCourseWithProgress(courseId: ID) {
  const { source } = await getLearningContext();
  const course = await source.getCourse(courseId);
  if (!course) return null;
  const progress = await source.listConceptProgress(courseId);
  return { course, progressByConcept: new Map(progress.map((p) => [p.conceptId, p])) };
}

/** Lookup helper used to label attempts, activity and recommendations. */
export async function getConceptIndex() {
  const { source } = await getLearningContext();
  const summaries = await source.listCourses();
  const courses = (await Promise.all(summaries.map((c) => source.getCourse(c.id)))).filter(
    (c): c is Course => c !== null,
  );
  const concepts = new Map<ID, Concept & { courseId: ID; courseTitle: string }>();
  for (const course of courses) {
    for (const chapter of course.chapters) {
      for (const concept of chapter.concepts) {
        concepts.set(concept.id, { ...concept, courseId: course.id, courseTitle: course.title });
      }
    }
  }
  const courseTitles = new Map(summaries.map((c) => [c.id, c.title]));
  return { concepts, courseTitles };
}
