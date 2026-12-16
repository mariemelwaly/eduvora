import { z } from "zod";

// Lesson content model v2 (same as the frontend's step-by-step lessons):
// each concept has a type, its PDF pages, a "big idea", one interactive activity,
// key points, a full explanation, a passage from the PDF and a 3-question quiz.

export const CONCEPT_TYPES = ["definition", "relationship", "calculation", "procedure", "application"] as const;
export type ConceptType = (typeof CONCEPT_TYPES)[number];

// The activity that fits each kind of concept.
export const ACTIVITY_FOR_TYPE = {
  definition: "cards", // flip cards: term -> meaning
  relationship: "chain", // cause -> effect links
  calculation: "worked", // a worked example from the PDF, step by step
  procedure: "steps", // steps, then "put them in order"
  application: "scenario", // a situation: choose what applies
} as const satisfies Record<ConceptType, string>;
export type ActivityKind = (typeof ACTIVITY_FOR_TYPE)[ConceptType];

// ---------- What Gemini must return (checked with zod) ----------
// The v2 extras are lenient (.catch): a small mistake there only removes that extra,
// it never throws away the whole course. Titles, summaries and quizzes stay strict.

export const quizQuestionSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string(),
});

const text = z.string().catch("");
const texts = z.array(z.string()).catch([]);
const page = z.number().int().catch(0);

const aiActivitySchema = z
  .object({
    kind: z.string(),
    cards: z.array(z.object({ term: text, meaning: text, example: text })).catch([]),
    links: z.array(z.object({ cause: text, effect: text })).catch([]),
    problem: text,
    steps: texts,
    result: text,
    situation: text,
    question: text,
    options: z.array(z.object({ text: text, correct: z.boolean().catch(false), feedback: text })).catch([]),
  })
  .partial()
  .nullable()
  .catch(null);
export type AiActivity = z.infer<typeof aiActivitySchema>;

export const aiConceptSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  type: z.enum(CONCEPT_TYPES).catch("definition"),
  fromPage: page,
  toPage: page,
  quote: text,
  bigIdea: text,
  activity: aiActivitySchema,
  keyPoints: texts,
  explanation: text,
  quiz: z.array(quizQuestionSchema).min(1),
});

export const aiChapterSchema = z.object({
  title: z.string().min(1),
  fromPage: page,
  toPage: page,
  concepts: z.array(aiConceptSchema).min(1),
});

export const aiLessonPlanSchema = z.object({
  chapters: z.array(aiChapterSchema).min(1),
});

export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type AiConcept = z.infer<typeof aiConceptSchema>;
export type AiLessonPlan = z.infer<typeof aiLessonPlanSchema>;

// The same shape as a plain JSON Schema, sent to Gemini so it
// always answers with valid JSON in exactly this structure.
const str = { type: "string" };
const strs = { type: "array", items: str };
const int = { type: "integer" };

const quizQuestionJson = {
  type: "object",
  properties: {
    question: str,
    options: { type: "array", items: str, minItems: 4, maxItems: 4 },
    correctIndex: { type: "integer", minimum: 0, maximum: 3 },
    explanation: str,
  },
  required: ["question", "options", "correctIndex", "explanation"],
};

// One flat object for every activity kind (simpler for Gemini than a union):
// only "kind" is required, Gemini fills the fields of that kind.
const activityJson = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["cards", "chain", "worked", "steps", "scenario"] },
    cards: { type: "array", items: { type: "object", properties: { term: str, meaning: str, example: str }, required: ["term", "meaning"] } },
    links: { type: "array", items: { type: "object", properties: { cause: str, effect: str }, required: ["cause", "effect"] } },
    problem: str,
    steps: strs,
    result: str,
    situation: str,
    question: str,
    options: {
      type: "array",
      items: { type: "object", properties: { text: str, correct: { type: "boolean" }, feedback: str }, required: ["text", "correct", "feedback"] },
    },
  },
  required: ["kind"],
};

export const aiLessonPlanJsonSchema = {
  type: "object",
  properties: {
    chapters: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: str,
          fromPage: int,
          toPage: int,
          concepts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: str,
                summary: str,
                type: { type: "string", enum: [...CONCEPT_TYPES] },
                fromPage: int,
                toPage: int,
                quote: str,
                bigIdea: str,
                activity: activityJson,
                keyPoints: strs,
                explanation: str,
                quiz: { type: "array", items: quizQuestionJson },
              },
              required: ["title", "summary", "type", "fromPage", "toPage", "quote", "bigIdea", "activity", "keyPoints", "explanation", "quiz"],
            },
          },
        },
        required: ["title", "fromPage", "toPage", "concepts"],
      },
    },
  },
  required: ["chapters"],
};

// ---------- The cleaned-up lesson we store and send to the frontend ----------

export interface PageRange {
  from: number;
  to: number;
}

export type LessonActivity =
  | { kind: "cards"; cards: Array<{ term: string; meaning: string; example?: string }> }
  | { kind: "chain"; links: Array<{ cause: string; effect: string }> }
  | { kind: "worked"; problem: string; steps: string[]; result: string }
  | { kind: "steps"; steps: string[]; orderable: boolean }
  | {
      kind: "scenario";
      situation: string;
      question: string;
      options: Array<{ text: string; correct: boolean; feedback: string }>;
    };

/** Stored in concepts.lesson (jsonb). */
export interface LessonContent {
  bigIdea: string;
  /** null when Gemini's activity was not usable: the frontend skips the "Explore" step. */
  activity: LessonActivity | null;
  keyPoints: string[];
  explanation: string;
  /** A passage copied from the PDF, only when we found it in the PDF text. */
  source: { pages: PageRange; excerpt: string } | null;
}

/** A plan after cleaning: what saveLessons() stores. */
export interface CleanConcept {
  title: string;
  summary: string;
  type: ConceptType;
  pages: PageRange | null;
  lesson: LessonContent;
  quiz: QuizQuestion[];
}
export interface CleanChapter {
  title: string;
  pages: PageRange | null;
  concepts: CleanConcept[];
}
export interface CleanPlan {
  chapters: CleanChapter[];
}

// ---------- What our API returns to the frontend ----------

export interface Concept {
  id: string;
  title: string;
  summary: string;
  /** null on courses made before lessons v2. */
  type: ConceptType | null;
  pages: PageRange | null;
  lesson: LessonContent | null;
  quiz: QuizQuestion[];
}

export interface Chapter {
  id: string;
  title: string;
  pages: PageRange | null;
  concepts: Concept[];
}

export type DocumentStatus = "processing" | "ready" | "failed";

export interface LessonsResponse {
  documentId: string;
  fileName: string;
  status: DocumentStatus;
  createdAt: string;
  /** null on courses made before lessons v2. */
  pageCount: number | null;
  chapters: Chapter[];
}

// One row in the list of documents (GET /api/documents).
export interface DocumentSummary {
  documentId: string;
  fileName: string;
  status: DocumentStatus;
  createdAt: string;
  chapterCount: number;
  conceptCount: number;
}
