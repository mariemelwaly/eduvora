import "server-only";
import { getLearningContext } from "../context";
import { getConceptIndex } from "../courses/queries";

/** Recent learning activity with course/concept titles resolved. */
export async function getRecentActivity(limit = 5) {
  const { source } = await getLearningContext();
  const [events, { concepts, courseTitles }] = await Promise.all([
    source.listRecentActivity(limit),
    getConceptIndex(),
  ]);
  return events.map((e) => ({
    ...e,
    courseTitle: courseTitles.get(e.courseId) ?? null,
    conceptTitle: e.conceptId ? (concepts.get(e.conceptId)?.title ?? null) : null,
  }));
}
