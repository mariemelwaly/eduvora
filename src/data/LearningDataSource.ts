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
 * Everything the personal space reads, for ONE user.
 * A data source is always created for a specific session — it never takes a user id
 * from the caller, so a page can't ask for someone else's data.
 *
 * Implementations:
 *   - DemoDataSource      (src/data/demo)      read-only sample data, Phase 2a
 *   - ApiDataSource       (src/data/api)       the EDUVORA backend (backend/), real generated lessons
 *   - SupabaseDataSource  (src/data/supabase)  real data, Member 3, Phase 2b
 */
export interface LearningDataSource {
  readonly kind: "demo" | "api" | "supabase";

  getProfile(): Promise<UserProfile>;

  listCourses(): Promise<CourseSummary[]>;
  /** null when the course doesn't exist or doesn't belong to this user. */
  getCourse(courseId: ID): Promise<Course | null>;

  getProgressSummary(): Promise<ProgressSummary>;
  listConceptProgress(courseId?: ID): Promise<ConceptProgress[]>;
  listRecentAttempts(limit: number): Promise<Attempt[]>;
  listRecentActivity(limit: number): Promise<ActivityEvent[]>;

  /** Where the learner stopped (most recently studied unfinished concept). */
  getContinueLearning(): Promise<Recommendation | null>;
  /** What the adaptive engine suggests next. */
  getRecommendation(): Promise<Recommendation | null>;
}
