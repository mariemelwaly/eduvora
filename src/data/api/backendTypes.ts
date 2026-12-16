/**
 * JSON shapes returned by the EDUVORA backend (backend/src/types/lesson.ts).
 * Keep in sync with backend/README.md → API.
 */
import type { ConceptType, LessonContent, PageRange, QuizQuestion } from "@/types/domain";

export type BackendStatus = "processing" | "ready" | "failed";

export type BackendConcept = {
  id: string;
  title: string;
  summary: string;
  /** The v2 fields are null on courses made before lessons v2 (or before migration 002). */
  type: ConceptType | null;
  pages: PageRange | null;
  lesson: LessonContent | null;
  quiz: QuizQuestion[];
};
export type BackendChapter = { id: string; title: string; pages: PageRange | null; concepts: BackendConcept[] };

/** POST /api/documents and GET /api/documents/:id */
export type BackendLessons = {
  documentId: string;
  fileName: string;
  status: BackendStatus;
  createdAt: string;
  pageCount: number | null;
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
