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
  /** Page numbers printed on the PDF's pages, by PDF page index ("4" → "21"). Absent on older courses. */
  pageLabels?: Record<string, string>;
  /** Parts of the PDF that did not become lessons, and why. Absent on older courses. */
  coverage?: CoverageNote[];
  /** How the generated content was checked against the PDF. Absent on older courses. */
  grounding?: GroundingSummary;
};

/** Why part of a PDF is not in the lessons (shown to the learner with its pages, never hidden). */
export type CoverageReason =
  | "cover"
  | "toc"
  | "scanned"
  | "unreadable"
  | "figure"
  | "not_analyzed"
  | "no_concept"
  | "exercise_unlinked"
  | "exercise_no_answer";

export type CoverageNote = { title: string; pages: number[]; reason: CoverageReason };

/**
 * Result of checking every generated statement and question against the PDF:
 * verified content is shown; rejected content is removed (and counted); unreadable pages
 * (scans) and pictures can't be checked and are listed so the learner can read them in the PDF.
 */
export type GroundingSummary = {
  statements: { verified: number; rejected: number };
  questions: { verified: number; rejected: number };
  /** Page references that pointed to the wrong page and were corrected. */
  pageRefsCorrected: number;
  /** Concepts whose generated content could not be verified at all (only their PDF passage is shown). */
  unverifiedConcepts: number;
  unreadablePages: number[];
  figurePages: number[];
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
  /** How its generated content was checked against the PDF. Absent on older and sample courses. */
  verification?: ConceptVerification;
  /** false when no question could be verified: the concept can't be mastered and never blocks the path. */
  hasQuiz?: boolean;
};

/**
 * verified: everything shown was found in the PDF · partial: some generated items were removed ·
 * unverified: nothing generated could be checked; only the PDF passage (with its pages) is shown.
 */
export type ConceptVerification = "verified" | "partial" | "unverified";

/* ---------------------------------------------------------------- lessons */

/** One multiple-choice question. answerIndex never leaves the server. */
export type QuizQuestion = {
  id: ID;
  prompt: string;
  choices: string[];
  answerIndex: number;
  /** Why the answer is right, grounded in the PDF. */
  explanation: string;
  /** The verbatim passage of the PDF that proves the answer (server-side only). */
  evidence?: { pages: PageRange; quote: string };
};

/**
 * The interactive activity at the heart of a lesson. Its kind follows the concept type:
 *   definition → cards       flip cards: term → short meaning (+ example from the PDF)
 *   relationship → chain     cause → effect links revealed one at a time
 *   calculation → worked     a worked example: steps revealed one by one, then the result
 *   procedure → steps        a step player, then a "put the steps in order" challenge
 *   application → scenario   a situation from the course; pick the idea/action that applies
 * Activities are practice: they give instant feedback in the browser and don't affect mastery
 * (only the server-graded quiz does).
 */
export type LessonActivity =
  | { kind: "cards"; cards: Array<{ term: string; meaning: string; example?: string }> }
  | { kind: "chain"; links: Array<{ cause: string; effect: string }> }
  | { kind: "worked"; problem: string; steps: string[]; result: string }
  | { kind: "steps"; steps: string[]; /** true when the order matters (procedures) → order challenge */ orderable: boolean }
  | { kind: "scenario"; situation: string; question: string; options: Array<{ text: string; correct: boolean; feedback: string }> };

export type LessonActivityKind = LessonActivity["kind"];

/** Generated learning content for one concept (content model v2). */
export type Lesson = {
  conceptId: ID;
  activityKind: ActivityKind;
  /** v2. Absent on lessons stored before the interactive model (upgraded when read). */
  version?: 2;
  /** The concept in one short sentence (≤ ~15 words). */
  bigIdea?: string;
  activity?: LessonActivity;
  /** Short takeaways (≤ ~12 words each), different from the big idea. */
  keyPoints: string[];
  /** Full explanation, shown on demand ("Explain more"). Empty when only the PDF passage exists. */
  explanation: string;
  /** Verbatim passage from the PDF, shown on demand ("See it in your PDF"). */
  source?: { pages: PageRange; excerpt: string };
  quiz: QuizQuestion[];
  /** Result of the grounding check (absent on lessons made before it existed). */
  verification?: { status: ConceptVerification; removed: number };
};

/** What the browser receives: every v2 field filled in, and the quiz without answers. */
export type PublicLesson = Omit<Lesson, "quiz" | "version" | "bigIdea" | "activity" | "source" | "verification"> & {
  verification: { status: ConceptVerification; removed: number } | null;
  bigIdea: string;
  activity: LessonActivity | null;
  source: { pages: PageRange; excerpt: string } | null;
  quiz: Array<Omit<QuizQuestion, "answerIndex" | "explanation">>;
};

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
