import "server-only";
import type { LearningDataSource } from "@/data/LearningDataSource";
import { getLearningState, getStoredCourse, listStoredCourses, type LearningState } from "@/lib/store/workspaceStore";
import type {
  ActivityEvent,
  Attempt,
  ConceptProgress,
  Course,
  CourseSummary,
  ID,
  ProgressSummary,
  Recommendation,
  UserProfile,
} from "@/types/domain";

/**
 * Demo session WITH a workspace: the visitor's own uploaded courses and real progress,
 * shown next to the read-only sample courses of the wrapped data source.
 */
export class WorkspaceDataSource implements LearningDataSource {
  readonly kind = "demo" as const;

  constructor(
    private readonly workspaceId: string,
    private readonly samples: LearningDataSource,
  ) {}

  getProfile(): Promise<UserProfile> {
    return this.samples.getProfile();
  }

  async listCourses(): Promise<CourseSummary[]> {
    const [own, samples, learning] = await Promise.all([
      listStoredCourses(this.workspaceId),
      this.samples.listCourses(),
      getLearningState(this.workspaceId),
    ]);
    const mine = own.map((s) => toSummary(withCounts(s.course, learning)));
    return [...mine, ...samples].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getCourse(courseId: ID): Promise<Course | null> {
    const stored = await getStoredCourse(this.workspaceId, courseId);
    if (stored) return withCounts(stored.course, await getLearningState(this.workspaceId));
    return this.samples.getCourse(courseId);
  }

  async getProgressSummary(): Promise<ProgressSummary> {
    const [summary, own] = await Promise.all([this.samples.getProgressSummary(), this.ownProgress()]);
    const merged = { ...summary };
    for (const p of own) {
      merged[p.status]++;
      merged.totalConcepts++;
    }
    return merged;
  }

  async listConceptProgress(courseId?: ID): Promise<ConceptProgress[]> {
    const own = await this.ownProgress(courseId);
    if (courseId && own.length > 0) return own;
    if (courseId && (await getStoredCourse(this.workspaceId, courseId))) return own;
    return [...own, ...(await this.samples.listConceptProgress(courseId))];
  }

  async listRecentAttempts(limit: number): Promise<Attempt[]> {
    const [learning, samples] = await Promise.all([getLearningState(this.workspaceId), this.samples.listRecentAttempts(limit)]);
    return [...learning.attempts, ...samples].sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt)).slice(0, limit);
  }

  async listRecentActivity(limit: number): Promise<ActivityEvent[]> {
    const [learning, samples] = await Promise.all([getLearningState(this.workspaceId), this.samples.listRecentActivity(limit)]);
    return [...learning.activity, ...samples].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, limit);
  }

  /** The concept of the latest real attempt, unless it's already mastered. */
  async getContinueLearning(): Promise<Recommendation | null> {
    const learning = await getLearningState(this.workspaceId);
    const last = [...learning.attempts].sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt))[0];
    if (last) {
      const progress = learning.progress.find((p) => p.conceptId === last.conceptId && p.courseId === last.courseId);
      if (progress && progress.status !== "mastered" && (await getStoredCourse(this.workspaceId, last.courseId))) {
        return { courseId: last.courseId, conceptId: last.conceptId, reason: "continue" };
      }
    }
    return (await this.nextInOwnCourses()) ?? this.samples.getContinueLearning();
  }

  /** Real courses first: a concept to review, else the next unstarted one in path order. */
  async getRecommendation(): Promise<Recommendation | null> {
    return (await this.nextInOwnCourses()) ?? this.samples.getRecommendation();
  }

  /* ---------------------------------------------------------------- helpers */

  private async nextInOwnCourses(): Promise<Recommendation | null> {
    const own = await this.ownProgress();
    const review = own.find((p) => p.status === "needs_review");
    if (review) return { courseId: review.courseId, conceptId: review.conceptId, reason: "needs_review" };
    const next = own.find((p) => p.status === "not_started" || p.status === "in_progress");
    return next ? { courseId: next.courseId, conceptId: next.conceptId, reason: "next_in_path" } : null;
  }

  /** Progress for every concept of the visitor's ready courses, in path order (not_started filled in). */
  private async ownProgress(courseId?: ID): Promise<ConceptProgress[]> {
    const [own, learning] = await Promise.all([listStoredCourses(this.workspaceId), getLearningState(this.workspaceId)]);
    const byKey = new Map(learning.progress.map((p) => [`${p.courseId}/${p.conceptId}`, p]));
    const result: ConceptProgress[] = [];
    for (const { course } of own.sort((a, b) => b.course.createdAt.localeCompare(a.course.createdAt))) {
      if (course.status !== "ready" || (courseId && course.id !== courseId)) continue;
      for (const chapter of course.chapters) {
        for (const concept of chapter.concepts) {
          result.push(
            byKey.get(`${course.id}/${concept.id}`) ?? {
              courseId: course.id,
              conceptId: concept.id,
              status: "not_started",
              masteryPercent: 0,
              attemptCount: 0,
              lastAttemptAt: null,
            },
          );
        }
      }
    }
    return result;
  }
}

/** Fills the counts that depend on learning progress. */
function withCounts(course: Course, learning: LearningState): Course {
  const mine = learning.progress.filter((p) => p.courseId === course.id);
  const lastStudiedAt = mine.reduce<string | null>(
    (latest, p) => (p.lastAttemptAt && (!latest || p.lastAttemptAt > latest) ? p.lastAttemptAt : latest),
    null,
  );
  return {
    ...course,
    masteredConceptCount: mine.filter((p) => p.status === "mastered").length,
    lastStudiedAt,
  };
}

function toSummary(course: Course): CourseSummary {
  const summary: CourseSummary & { chapters?: unknown } = { ...course };
  delete summary.chapters;
  return summary;
}
