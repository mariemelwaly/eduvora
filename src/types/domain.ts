/**
 * EDUVORA domain contract — v0 (DRAFT).
 *
 * Shared by the frontend (Member 1), the 3D world (Member 2) and the backend/AI (Member 3).
 * Changing a type here is a team decision: see docs/CONTRACTS.md for owners and open questions.
 *
 * Conventions: ids are opaque strings; dates are ISO-8601 strings (UTC);
 * page numbers are 1-based and refer to the original PDF.
 */

export type ID = string;
export type ISODateString = string;

/** Languages a course can be learned in (same set as the interface languages). */
export type LearningLanguage = "en" | "fr" | "ar";

/** Inclusive page range in the original PDF. */
export type PageRange = { from: number; to: number };

/* ------------------------------------------------------------------ users */

export type UserProfile = {
  id: ID;
  displayName: string;
  preferredLearningLanguage: LearningLanguage;
};

/* ---------------------------------------------------------------- courses */

export type CourseStatus = "processing" | "ready" | "failed";

export type CourseSummary = {
  id: ID;
  title: string;
  learningLanguage: LearningLanguage;
  status: CourseStatus;
  sourceFileName: string;
  /** Unknown until text extraction has run. */
  pageCount: number | null;
  chapterCount: number;
  conceptCount: number;
  masteredConceptCount: number;
  createdAt: ISODateString;
  lastStudiedAt: ISODateString | null;
  /** Present while status === "processing". */
  processing?: { jobId: ID; step: ProcessingStep };
  /** Present when status === "failed". */
  failure?: { step: ProcessingStep; code: ProcessingErrorCode };
  /** true for the fixed demo sample courses (read-only, no lessons). */
  isSample?: boolean;
  /** How a real course was analyzed. Absent on sample courses. */
  analysis?: CourseAnalysisInfo;
};

/** "gemini" = AI analysis (Google Gemini); "local" = offline fallback analyzer (no API key or AI unavailable). */
export type AnalysisEngine = "gemini" | "local";

export type CourseAnalysisInfo = {
  engine: AnalysisEngine;
  /** Pages actually sent to analysis (may be fewer than pageCount for very long PDFs). */
  pagesAnalyzed: number;
};

export type Course = CourseSummary & {
  chapters: Chapter[];
};

export type Chapter = {
  id: ID;
  /** 1-based order in the course. */
  index: number;
  title: string;
  pages: PageRange;
  concepts: Concept[];
};

/** Drives which activity the adaptive engine picks (see landing "Adaptive learning"). */
export type ConceptType = "definition" | "relationship" | "calculation" | "procedure" | "application";

export type Concept = {
  id: ID;
  chapterId: ID;
  title: string;
  /** Short, PDF-grounded summary. */
  summary: string;
  type: ConceptType;
  sourcePages: PageRange;
};

/* ---------------------------------------------------------------- lessons */

/** One multiple-choice question. answerIndex never leaves the server. */
export type QuizQuestion = {
  id: ID;
  prompt: string;
  choices: string[];
  answerIndex: number;
  /** Why the answer is right, grounded in the PDF. */
  explanation: string;
};

/** Generated learning content for one concept. */
export type Lesson = {
  conceptId: ID;
  activityKind: ActivityKind;
  explanation: string;
  keyPoints: string[];
  quiz: QuizQuestion[];
};

/** What the browser receives: the quiz without answers. */
export type PublicLesson = Omit<Lesson, "quiz"> & { quiz: Array<Omit<QuizQuestion, "answerIndex" | "explanation">> };

/* --------------------------------------------------------------- progress */

export type MasteryStatus = "not_started" | "in_progress" | "mastered" | "needs_review";

export type ConceptProgress = {
  courseId: ID;
  conceptId: ID;
  status: MasteryStatus;
  /** 0–100. */
  masteryPercent: number;
  attemptCount: number;
  lastAttemptAt: ISODateString | null;
};

export type ProgressSummary = Record<MasteryStatus, number> & { totalConcepts: number };

/** Activity formats; the 3D stations (Member 2) host these. */
export type ActivityKind =
  | "visual_cards"
  | "concept_map"
  | "step_exercise"
  | "simulation"
  | "scenario"
  | "challenge";

export type Attempt = {
  id: ID;
  courseId: ID;
  conceptId: ID;
  activityKind: ActivityKind;
  correct: boolean;
  attemptedAt: ISODateString;
};

export type ActivityEventType =
  | "course_added"
  | "course_ready"
  | "concept_started"
  | "concept_mastered"
  | "challenge_completed";

export type ActivityEvent = {
  id: ID;
  type: ActivityEventType;
  courseId: ID;
  conceptId?: ID;
  occurredAt: ISODateString;
};

/** "Where to go next" — produced by the adaptive engine. */
export type Recommendation = {
  courseId: ID;
  conceptId: ID;
  reason: "continue" | "needs_review" | "next_in_path";
};

/* ------------------------------------------------------------- processing */

/** Real pipeline steps, in order. The processing UI renders exactly these. */
export const processingSteps = [
  "uploading",
  "extracting",
  "identifying_chapters",
  "analyzing_concepts",
  "generating_activities",
] as const;
export type ProcessingStep = (typeof processingSteps)[number];

export type ProcessingStatus = ProcessingStep | "completed" | "failed";

export type ProcessingErrorCode = "unreadable_pdf" | "no_text_found" | "file_too_large" | "analysis_failed";

export type ProcessingJob = {
  id: ID;
  courseId: ID;
  status: ProcessingStatus;
  /** Set when status === "failed". */
  failedStep?: ProcessingStep;
  errorCode?: ProcessingErrorCode;
  startedAt: ISODateString;
  updatedAt: ISODateString;
};
