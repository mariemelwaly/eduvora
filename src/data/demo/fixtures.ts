import type {
  ActivityEvent,
  Attempt,
  ConceptProgress,
  ConceptType,
  CourseStatus,
  PageRange,
  ProcessingErrorCode,
  ProcessingStep,
  Recommendation,
} from "@/types/domain";

/*
 * DEMO FIXTURES — language-neutral sample data (ids, numbers, dates, statuses).
 * All visible text lives in ./content/<locale>.json, keyed by these ids.
 * Nothing here is real user data, and nothing is ever written back.
 */

export const DEMO_USER_ID = "demo-user";

type ConceptFixture = { id: string; type: ConceptType; pages: PageRange };
type ChapterFixture = { id: string; pages: PageRange; concepts: ConceptFixture[] };
type CourseFixture = {
  id: string;
  fileName: string;
  status: CourseStatus;
  pageCount: number | null;
  createdAt: string;
  lastStudiedAt: string | null;
  chapters: ChapterFixture[];
  processingStep?: ProcessingStep;
  failure?: { step: ProcessingStep; code: ProcessingErrorCode };
};

export const courseFixtures: CourseFixture[] = [
  {
    id: "biology-photosynthesis",
    fileName: "biology-ch3-photosynthesis.pdf",
    status: "ready",
    pageCount: 24,
    createdAt: "2026-12-01T09:12:00Z",
    lastStudiedAt: "2026-12-09T18:20:00Z",
    chapters: [
      {
        id: "bio-c1",
        pages: { from: 10, to: 13 },
        concepts: [
          { id: "bio-leaf", type: "definition", pages: { from: 10, to: 11 } },
          { id: "bio-chlorophyll", type: "definition", pages: { from: 12, to: 12 } },
          { id: "bio-spectrum", type: "relationship", pages: { from: 12, to: 13 } },
        ],
      },
      {
        id: "bio-c2",
        pages: { from: 14, to: 15 },
        concepts: [
          { id: "bio-photosystems", type: "definition", pages: { from: 14, to: 14 } },
          { id: "bio-electron", type: "procedure", pages: { from: 14, to: 15 } },
          { id: "bio-atp", type: "relationship", pages: { from: 15, to: 15 } },
        ],
      },
      {
        id: "bio-c3",
        pages: { from: 16, to: 19 },
        concepts: [
          { id: "bio-fixation", type: "procedure", pages: { from: 16, to: 17 } },
          { id: "bio-equation", type: "calculation", pages: { from: 18, to: 18 } },
          { id: "bio-limiting", type: "application", pages: { from: 19, to: 19 } },
        ],
      },
    ],
  },
  {
    id: "economics-markets",
    fileName: "microeconomics-unit2-markets.pdf",
    status: "ready",
    pageCount: 32,
    createdAt: "2026-11-24T14:40:00Z",
    lastStudiedAt: "2026-12-07T16:05:00Z",
    chapters: [
      {
        id: "eco-c1",
        pages: { from: 5, to: 12 },
        concepts: [
          { id: "eco-demand", type: "definition", pages: { from: 5, to: 6 } },
          { id: "eco-curves", type: "relationship", pages: { from: 7, to: 9 } },
          { id: "eco-equilibrium", type: "calculation", pages: { from: 10, to: 12 } },
        ],
      },
      {
        id: "eco-c2",
        pages: { from: 13, to: 20 },
        concepts: [
          { id: "eco-elasticity", type: "calculation", pages: { from: 13, to: 15 } },
          { id: "eco-determinants", type: "relationship", pages: { from: 16, to: 17 } },
          { id: "eco-pricing", type: "application", pages: { from: 18, to: 20 } },
        ],
      },
    ],
  },
  {
    id: "chemistry-bonds",
    fileName: "chemistry-chemical-bonds.pdf",
    status: "processing",
    pageCount: 18,
    createdAt: "2026-12-10T09:05:00Z",
    lastStudiedAt: null,
    chapters: [],
    processingStep: "analyzing_concepts",
  },
  {
    id: "statistics-intro",
    fileName: "statistics-scanned-notes.pdf",
    status: "failed",
    pageCount: null,
    createdAt: "2026-12-08T11:30:00Z",
    lastStudiedAt: null,
    chapters: [],
    failure: { step: "extracting", code: "no_text_found" },
  },
];

const p = (
  courseId: string,
  conceptId: string,
  status: ConceptProgress["status"],
  masteryPercent: number,
  attemptCount: number,
  lastAttemptAt: string | null,
): ConceptProgress => ({ courseId, conceptId, status, masteryPercent, attemptCount, lastAttemptAt });

export const progressFixtures: ConceptProgress[] = [
  p("biology-photosynthesis", "bio-leaf", "mastered", 100, 2, "2026-12-02T17:00:00Z"),
  p("biology-photosynthesis", "bio-chlorophyll", "mastered", 100, 3, "2026-12-03T18:10:00Z"),
  p("biology-photosynthesis", "bio-spectrum", "mastered", 90, 4, "2026-12-05T19:30:00Z"),
  p("biology-photosynthesis", "bio-photosystems", "in_progress", 72, 3, "2026-12-09T17:50:00Z"),
  p("biology-photosynthesis", "bio-electron", "in_progress", 45, 2, "2026-12-09T18:20:00Z"),
  p("biology-photosynthesis", "bio-atp", "not_started", 0, 0, null),
  p("biology-photosynthesis", "bio-fixation", "needs_review", 40, 4, "2026-12-08T20:15:00Z"),
  p("biology-photosynthesis", "bio-equation", "not_started", 0, 0, null),
  p("biology-photosynthesis", "bio-limiting", "not_started", 0, 0, null),
  p("economics-markets", "eco-demand", "mastered", 96, 2, "2026-11-26T15:00:00Z"),
  p("economics-markets", "eco-curves", "mastered", 88, 3, "2026-11-29T16:20:00Z"),
  p("economics-markets", "eco-equilibrium", "in_progress", 60, 3, "2026-12-07T16:05:00Z"),
  p("economics-markets", "eco-elasticity", "needs_review", 35, 5, "2026-12-06T14:45:00Z"),
  p("economics-markets", "eco-determinants", "not_started", 0, 0, null),
  p("economics-markets", "eco-pricing", "not_started", 0, 0, null),
];

export const attemptFixtures: Attempt[] = [
  { id: "a8", courseId: "biology-photosynthesis", conceptId: "bio-electron", activityKind: "simulation", correct: true, attemptedAt: "2026-12-09T18:20:00Z" },
  { id: "a7", courseId: "biology-photosynthesis", conceptId: "bio-photosystems", activityKind: "visual_cards", correct: true, attemptedAt: "2026-12-09T17:50:00Z" },
  { id: "a6", courseId: "biology-photosynthesis", conceptId: "bio-fixation", activityKind: "challenge", correct: false, attemptedAt: "2026-12-08T20:15:00Z" },
  { id: "a5", courseId: "biology-photosynthesis", conceptId: "bio-fixation", activityKind: "simulation", correct: false, attemptedAt: "2026-12-08T20:02:00Z" },
  { id: "a4", courseId: "economics-markets", conceptId: "eco-equilibrium", activityKind: "step_exercise", correct: true, attemptedAt: "2026-12-07T16:05:00Z" },
  { id: "a3", courseId: "economics-markets", conceptId: "eco-elasticity", activityKind: "challenge", correct: false, attemptedAt: "2026-12-06T14:45:00Z" },
  { id: "a2", courseId: "biology-photosynthesis", conceptId: "bio-spectrum", activityKind: "concept_map", correct: true, attemptedAt: "2026-12-05T19:30:00Z" },
];

export const activityFixtures: ActivityEvent[] = [
  { id: "e7", type: "course_added", courseId: "chemistry-bonds", occurredAt: "2026-12-10T09:05:00Z" },
  { id: "e6", type: "concept_started", courseId: "biology-photosynthesis", conceptId: "bio-electron", occurredAt: "2026-12-09T18:20:00Z" },
  { id: "e5", type: "challenge_completed", courseId: "biology-photosynthesis", conceptId: "bio-fixation", occurredAt: "2026-12-08T20:15:00Z" },
  { id: "e4", type: "course_added", courseId: "statistics-intro", occurredAt: "2026-12-08T11:30:00Z" },
  { id: "e3", type: "concept_started", courseId: "economics-markets", conceptId: "eco-equilibrium", occurredAt: "2026-12-07T16:05:00Z" },
  { id: "e2", type: "concept_mastered", courseId: "biology-photosynthesis", conceptId: "bio-spectrum", occurredAt: "2026-12-05T19:30:00Z" },
  { id: "e1", type: "course_ready", courseId: "biology-photosynthesis", occurredAt: "2026-12-01T09:20:00Z" },
];

export const continueFixture: Recommendation = {
  courseId: "biology-photosynthesis",
  conceptId: "bio-electron",
  reason: "continue",
};

export const recommendationFixture: Recommendation = {
  courseId: "biology-photosynthesis",
  conceptId: "bio-fixation",
  reason: "needs_review",
};
