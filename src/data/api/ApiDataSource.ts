import "server-only";
import { apiBaseUrl } from "@/config/api";
import { titleFromFileName } from "@/features/upload/rules";
import type { Locale } from "@/i18n/routing";
import type { LearningDataSource } from "@/data/LearningDataSource";
import type {
  Course,
  CourseSummary,
  ID,
  LearningLanguage,
  ProgressSummary,
  UserProfile,
} from "@/types/domain";
import type { BackendDocumentList, BackendLessons } from "./backendTypes";

/** Shown in the account menu: there are no real accounts yet, so everyone is a guest. */
const guestName: Record<Locale, string> = { en: "Guest", fr: "Invité", ar: "ضيف" };

/** Thrown when the backend can't be reached; the space's error page explains how to fix it. */
export class BackendUnavailableError extends Error {
  constructor(cause: unknown) {
    super(`EDUVORA backend unreachable at ${apiBaseUrl}`, { cause });
    this.name = "BackendUnavailableError";
  }
}

/**
 * REAL data from the EDUVORA backend (backend/): courses = uploaded PDFs, with the chapters,
 * concepts and quizzes Gemini generated. Read on every request (no cache), so a page refresh
 * reloads the lesson with GET /api/documents/:id.
 *
 * Concept types, page numbers and step-by-step lessons come from the backend (lessons v2);
 * they are null on courses made before v2. Progress isn't tracked by the backend: quiz results
 * live in the browser (features/learn/localProgress.ts), so these methods report "not started".
 */
export class ApiDataSource implements LearningDataSource {
  readonly kind = "api" as const;

  constructor(private readonly locale: Locale) {}

  async getProfile(): Promise<UserProfile> {
    return { id: "guest", displayName: guestName[this.locale], preferredLearningLanguage: this.locale };
  }

  async listCourses(): Promise<CourseSummary[]> {
    const data = await this.get<BackendDocumentList>("/api/documents");
    return (data?.documents ?? []).map((doc) => ({
      id: doc.documentId,
      title: courseTitle(doc.fileName),
      // The list has no lesson text to detect the language from; it isn't shown in the library.
      learningLanguage: this.locale,
      ...statusFields(doc.documentId, doc.status),
      sourceFileName: doc.fileName,
      pageCount: null,
      chapterCount: doc.chapterCount,
      conceptCount: doc.conceptCount,
      masteredConceptCount: 0,
      createdAt: doc.createdAt,
      lastStudiedAt: null,
    }));
  }

  async getCourse(courseId: ID): Promise<Course | null> {
    const doc = await this.get<BackendLessons>(`/api/documents/${encodeURIComponent(courseId)}`);
    if (!doc) return null;

    const concepts = doc.chapters.flatMap((c) => c.concepts);
    return {
      id: doc.documentId,
      title: courseTitle(doc.fileName),
      learningLanguage: detectLanguage(concepts.map((c) => `${c.title} ${c.summary}`).join(" "), this.locale),
      ...statusFields(doc.documentId, doc.status),
      sourceFileName: doc.fileName,
      pageCount: doc.pageCount ?? null,
      chapterCount: doc.chapters.length,
      conceptCount: concepts.length,
      masteredConceptCount: 0,
      createdAt: doc.createdAt,
      lastStudiedAt: null,
      chapters: doc.chapters.map((chapter, i) => ({
        id: chapter.id,
        index: i + 1,
        title: chapter.title,
        pages: chapter.pages ?? null,
        concepts: chapter.concepts.map((concept) => ({
          id: concept.id,
          chapterId: chapter.id,
          title: concept.title,
          summary: concept.summary,
          type: concept.type ?? null,
          sourcePages: concept.pages ?? null,
          quiz: concept.quiz,
          lesson: concept.lesson ?? null,
        })),
      })),
    };
  }

  /* Progress isn't tracked by the backend yet → honest empty values (no fake numbers). */

  async getProgressSummary(): Promise<ProgressSummary> {
    const courses = await this.listCourses();
    const total = courses.reduce((sum, c) => sum + c.conceptCount, 0);
    return { not_started: total, in_progress: 0, mastered: 0, needs_review: 0, totalConcepts: total };
  }

  async listConceptProgress() {
    return [];
  }

  async listRecentAttempts() {
    return [];
  }

  async listRecentActivity() {
    return [];
  }

  async getContinueLearning() {
    return null;
  }

  async getRecommendation() {
    return null;
  }

  /* ---------------------------------------------------------------- helpers */

  /** GET a backend path. 404 → null. Network problems → BackendUnavailableError. */
  private async get<T>(path: string): Promise<T | null> {
    let res: Response;
    try {
      res = await fetch(`${apiBaseUrl}${path}`, { cache: "no-store" });
    } catch (err) {
      throw new BackendUnavailableError(err);
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Backend ${path} answered HTTP ${res.status}`);
    return (await res.json()) as T;
  }
}

/** "the-water_cycle.pdf" → "The water cycle" (the backend doesn't store a title yet). */
function courseTitle(fileName: string) {
  const title = titleFromFileName(fileName) || fileName;
  return title.charAt(0).toLocaleUpperCase() + title.slice(1);
}

function statusFields(id: ID, status: BackendLessons["status"]): Pick<CourseSummary, "status" | "processing" | "failure"> {
  if (status === "processing") return { status, processing: { jobId: id, step: "analyzing_concepts" } };
  // The backend only records that analysis failed (usually Gemini), not the exact step.
  if (status === "failed") return { status, failure: { step: "analyzing_concepts", code: "analysis_failed" } };
  return { status };
}

/** Rough guess of the lessons' language (the backend doesn't store it yet). */
function detectLanguage(text: string, fallback: LearningLanguage): LearningLanguage {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters === 0) return fallback;
  const arabic = text.match(/[؀-ۿ]/g)?.length ?? 0;
  if (arabic / letters > 0.3) return "ar";

  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const count = (list: string[]) => words.filter((w) => list.includes(w)).length;
  const fr = count(["le", "la", "les", "des", "est", "une", "et", "du", "dans", "pour", "que", "qui", "sont"]);
  const en = count(["the", "and", "is", "of", "to", "in", "that", "are", "for", "with", "it", "this"]);
  return fr > en ? "fr" : "en";
}
