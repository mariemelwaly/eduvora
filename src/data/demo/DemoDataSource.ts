import "server-only";
import type { Locale } from "@/i18n/routing";
import type { LearningDataSource } from "@/data/LearningDataSource";
import type { Course, CourseSummary, ID, ProgressSummary, UserProfile } from "@/types/domain";
import en from "./content/en.json";
import fr from "./content/fr.json";
import ar from "./content/ar.json";
import {
  DEMO_USER_ID,
  activityFixtures,
  attemptFixtures,
  continueFixture,
  courseFixtures,
  progressFixtures,
  recommendationFixture,
} from "./fixtures";

type DemoContent = typeof en;
const contents: Record<Locale, DemoContent> = { en, fr, ar };

/**
 * READ-ONLY sample data for demo sessions.
 * Text is shown in the visitor's interface language so every demo screen is fully translated.
 * Nothing is persisted; there are no write methods on purpose.
 */
export class DemoDataSource implements LearningDataSource {
  readonly kind = "demo" as const;
  private readonly text: DemoContent;

  constructor(private readonly locale: Locale) {
    this.text = contents[locale];
  }

  async getProfile(): Promise<UserProfile> {
    return { id: DEMO_USER_ID, displayName: this.text.user.displayName, preferredLearningLanguage: this.locale };
  }

  async listCourses(): Promise<CourseSummary[]> {
    return courseFixtures
      .map((c) => this.toSummary(c.id))
      .filter((c): c is CourseSummary => c !== null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getCourse(courseId: ID): Promise<Course | null> {
    const fixture = courseFixtures.find((c) => c.id === courseId);
    const summary = this.toSummary(courseId);
    if (!fixture || !summary) return null;

    return {
      ...summary,
      chapters: fixture.chapters.map((ch, i) => ({
        id: ch.id,
        index: i + 1,
        title: this.chapterTitle(ch.id),
        pages: ch.pages,
        concepts: ch.concepts.map((co) => ({
          id: co.id,
          chapterId: ch.id,
          title: this.concept(co.id).title,
          summary: this.concept(co.id).summary,
          type: co.type,
          sourcePages: co.pages,
          // Sample data has no generated quizzes: lessons show an honest "no quiz" note.
          quiz: [],
          lesson: null,
        })),
      })),
    };
  }

  async getProgressSummary(): Promise<ProgressSummary> {
    const summary: ProgressSummary = { not_started: 0, in_progress: 0, mastered: 0, needs_review: 0, totalConcepts: 0 };
    for (const p of progressFixtures) {
      summary[p.status]++;
      summary.totalConcepts++;
    }
    return summary;
  }

  async listConceptProgress(courseId?: ID) {
    return progressFixtures.filter((p) => !courseId || p.courseId === courseId);
  }

  async listRecentAttempts(limit: number) {
    return attemptFixtures.slice(0, limit);
  }

  async listRecentActivity(limit: number) {
    return activityFixtures.slice(0, limit);
  }

  async getContinueLearning() {
    return continueFixture;
  }

  async getRecommendation() {
    return recommendationFixture;
  }

  /* ---------------------------------------------------------------- helpers */

  private toSummary(courseId: ID): CourseSummary | null {
    const c = courseFixtures.find((f) => f.id === courseId);
    if (!c) return null;
    const concepts = c.chapters.flatMap((ch) => ch.concepts);
    const mastered = progressFixtures.filter((p) => p.courseId === c.id && p.status === "mastered").length;

    return {
      id: c.id,
      title: this.text.courses[c.id as keyof DemoContent["courses"]].title,
      learningLanguage: this.locale,
      status: c.status,
      sourceFileName: c.fileName,
      pageCount: c.pageCount,
      chapterCount: c.chapters.length,
      conceptCount: concepts.length,
      masteredConceptCount: mastered,
      createdAt: c.createdAt,
      lastStudiedAt: c.lastStudiedAt,
      ...(c.processingStep && { processing: { jobId: `demo-job-${c.id}`, step: c.processingStep } }),
      ...(c.failure && { failure: c.failure }),
    };
  }

  private chapterTitle(id: string) {
    return this.text.chapters[id as keyof DemoContent["chapters"]];
  }

  private concept(id: string) {
    return this.text.concepts[id as keyof DemoContent["concepts"]];
  }
}
