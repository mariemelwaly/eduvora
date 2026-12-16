/**
 * JSON shapes returned by the EDUVORA backend (backend/src/types/lesson.ts).
 * Keep in sync with backend/README.md → API.
 */
import type { QuizQuestion } from "@/types/domain";

export type BackendStatus = "processing" | "ready" | "failed";

export type BackendConcept = { id: string; title: string; summary: string; quiz: QuizQuestion[] };
export type BackendChapter = { id: string; title: string; concepts: BackendConcept[] };

/** POST /api/documents and GET /api/documents/:id */
export type BackendLessons = {
  documentId: string;
  fileName: string;
  status: BackendStatus;
  createdAt: string;
  chapters: BackendChapter[];
};

/** GET /api/documents */
export type BackendDocumentList = {
  documents: Array<{
    documentId: string;
    fileName: string;
    status: BackendStatus;
    createdAt: string;
    chapterCount: number;
    conceptCount: number;
  }>;
};

/** Every backend error: { error: "English message", code: "..." } */
export type BackendError = { error: string; code?: string };
