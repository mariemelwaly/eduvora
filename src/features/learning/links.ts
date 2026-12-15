import { routes } from "@/config/brand";

/** Uploaded courses get ids "c-<uuid>" (see newCourseId); sample course ids never do. */
export const hasLessons = (courseId: string) => /^c-[0-9a-f-]{36}$/.test(courseId);

/** Where "go to this concept" leads: its lesson when it has one, else its place on the course page. */
export function conceptHref(courseId: string, conceptId: string) {
  return hasLessons(courseId)
    ? routes.space.learn(courseId, conceptId)
    : `${routes.space.course(courseId)}#concept-${conceptId}`;
}
