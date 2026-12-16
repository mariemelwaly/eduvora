import { z } from "zod";

// ---------- What Gemini must return (checked with zod) ----------

export const quizQuestionSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string(),
});

export const aiConceptSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  quiz: z.array(quizQuestionSchema).min(1),
});

export const aiChapterSchema = z.object({
  title: z.string().min(1),
  concepts: z.array(aiConceptSchema).min(1),
});

export const aiLessonPlanSchema = z.object({
  chapters: z.array(aiChapterSchema).min(1),
});

export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type AiLessonPlan = z.infer<typeof aiLessonPlanSchema>;

// The same shape as a plain JSON Schema, sent to Gemini so it
// always answers with valid JSON in exactly this structure.
const quizQuestionJson = {
  type: "object",
  properties: {
    question: { type: "string" },
    options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
    correctIndex: { type: "integer", minimum: 0, maximum: 3 },
    explanation: { type: "string" },
  },
  required: ["question", "options", "correctIndex", "explanation"],
};

export const aiLessonPlanJsonSchema = {
  type: "object",
  properties: {
    chapters: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          concepts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                summary: { type: "string" },
                quiz: { type: "array", items: quizQuestionJson },
              },
              required: ["title", "summary", "quiz"],
            },
          },
        },
        required: ["title", "concepts"],
      },
    },
  },
  required: ["chapters"],
};

// ---------- What our API returns to the frontend ----------

export interface Concept {
  id: string;
  title: string;
  summary: string;
  quiz: QuizQuestion[];
}

export interface Chapter {
  id: string;
  title: string;
  concepts: Concept[];
}

export type DocumentStatus = "processing" | "ready" | "failed";

export interface LessonsResponse {
  documentId: string;
  fileName: string;
  status: DocumentStatus;
  createdAt: string;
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
