import { supabase } from "../lib/supabase";
import type {
  Chapter,
  CleanPlan,
  ConceptType,
  DocumentStatus,
  DocumentSummary,
  LessonContent,
  LessonsResponse,
  PageRange,
  QuizQuestion,
} from "../types/lesson";

// ---------- Lessons v2 columns (supabase/migrations/002_lessons_v2.sql) ----------
// If that migration has not been run yet, we keep working the old way (titles,
// summaries and quizzes only) and print a warning, instead of failing uploads.

let v2Ready = false;
let warned = false;

export async function hasLessonsV2Columns(): Promise<boolean> {
  if (v2Ready) return true; // once found, they don't disappear
  const { error } = await supabase.from("concepts").select("id, type, from_page, to_page, lesson").limit(1);
  v2Ready = !error;
  if (error && !warned) {
    warned = true;
    console.warn(
      "Supabase: the lessons v2 columns are missing, so step-by-step lessons are NOT saved. " +
        "Run backend/supabase/migrations/002_lessons_v2.sql in the Supabase SQL Editor.",
    );
  }
  return v2Ready;
}

// Create the "documents" row first, so we have an id for everything else.
export async function createDocument(fileName: string): Promise<string> {
  const { data, error } = await supabase
    .from("documents")
    .insert({ file_name: fileName, status: "processing" })
    .select("id")
    .single();

  if (error) throw new Error(`Could not create document: ${error.message}`);
  return data.id as string;
}

export async function updateDocument(
  id: string,
  changes: { status?: DocumentStatus; storage_path?: string; page_count?: number },
): Promise<void> {
  const { page_count, ...rest } = changes;
  const row = page_count !== undefined && (await hasLessonsV2Columns()) ? changes : rest;
  if (Object.keys(row).length === 0) return;
  const { error } = await supabase.from("documents").update(row).eq("id", id);
  if (error) throw new Error(`Could not update document: ${error.message}`);
}

// Save the chapters and concepts that Gemini created (after lessonCleaner).
export async function saveLessons(documentId: string, plan: CleanPlan): Promise<void> {
  const v2 = await hasLessonsV2Columns();

  // 1) Insert all chapters at once and get back their new ids.
  const { data: chapterRows, error: chapterError } = await supabase
    .from("chapters")
    .insert(
      plan.chapters.map((chapter, index) => ({
        document_id: documentId,
        title: chapter.title,
        position: index,
        ...(v2 ? { from_page: chapter.pages?.from ?? null, to_page: chapter.pages?.to ?? null } : {}),
      })),
    )
    .select("id, position");

  if (chapterError) throw new Error(`Could not save chapters: ${chapterError.message}`);

  // 2) Link each concept to its chapter id (matched by position), then insert all concepts.
  const chapterIdByPosition = new Map<number, string>(
    chapterRows.map((row) => [row.position as number, row.id as string]),
  );

  const conceptRows = plan.chapters.flatMap((chapter, chapterIndex) =>
    chapter.concepts.map((concept, conceptIndex) => ({
      chapter_id: chapterIdByPosition.get(chapterIndex),
      title: concept.title,
      summary: concept.summary,
      quiz: concept.quiz,
      position: conceptIndex,
      ...(v2
        ? {
            type: concept.type,
            from_page: concept.pages?.from ?? null,
            to_page: concept.pages?.to ?? null,
            lesson: concept.lesson,
          }
        : {}),
    })),
  );

  const { error: conceptError } = await supabase.from("concepts").insert(conceptRows);
  if (conceptError) throw new Error(`Could not save concepts: ${conceptError.message}`);
}

// Shape of the rows Supabase returns for the query below (v2 columns may be missing).
interface DocumentRow {
  id: string;
  file_name: string;
  status: DocumentStatus;
  created_at: string;
  page_count?: number | null;
  chapters: {
    id: string;
    title: string;
    position: number;
    from_page?: number | null;
    to_page?: number | null;
    concepts: {
      id: string;
      title: string;
      summary: string;
      quiz: QuizQuestion[];
      position: number;
      type?: ConceptType | null;
      from_page?: number | null;
      to_page?: number | null;
      lesson?: LessonContent | null;
    }[];
  }[];
}

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

const pagesOf = (row: { from_page?: number | null; to_page?: number | null }): PageRange | null =>
  row.from_page ? { from: row.from_page, to: row.to_page ?? row.from_page } : null;

// Read a document with its chapters and concepts, in the JSON shape the frontend expects.
// Returns null if the document does not exist.
export async function getDocumentLessons(documentId: string): Promise<LessonsResponse | null> {
  const v2 = await hasLessonsV2Columns();
  const select = v2
    ? "id, file_name, status, created_at, page_count, chapters(id, title, position, from_page, to_page, " +
      "concepts(id, title, summary, quiz, position, type, from_page, to_page, lesson))"
    : "id, file_name, status, created_at, chapters(id, title, position, concepts(id, title, summary, quiz, position))";

  const { data, error } = await supabase.from("documents").select(select).eq("id", documentId).maybeSingle<DocumentRow>();

  if (error) throw new Error(`Could not load document: ${error.message}`);
  if (!data) return null;

  const chapters: Chapter[] = [...data.chapters].sort(byPosition).map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    pages: pagesOf(chapter),
    concepts: [...chapter.concepts].sort(byPosition).map((concept) => ({
      id: concept.id,
      title: concept.title,
      summary: concept.summary,
      type: concept.type ?? null,
      pages: pagesOf(concept),
      lesson: concept.lesson ?? null,
      quiz: concept.quiz,
    })),
  }));

  return {
    documentId: data.id,
    fileName: data.file_name,
    status: data.status,
    createdAt: data.created_at,
    pageCount: data.page_count ?? null,
    chapters,
  };
}

// List all documents, newest first, with how many chapters and concepts each has.
// (For "My Courses" in the frontend.)
export async function listDocuments(): Promise<DocumentSummary[]> {
  const { data, error } = await supabase
    .from("documents")
    .select("id, file_name, status, created_at, chapters(id, concepts(count))")
    .order("created_at", { ascending: false })
    .returns<
      {
        id: string;
        file_name: string;
        status: DocumentStatus;
        created_at: string;
        chapters: { id: string; concepts: { count: number }[] }[];
      }[]
    >();

  if (error) throw new Error(`Could not list documents: ${error.message}`);

  return data.map((doc) => ({
    documentId: doc.id,
    fileName: doc.file_name,
    status: doc.status,
    createdAt: doc.created_at,
    chapterCount: doc.chapters.length,
    conceptCount: doc.chapters.reduce((sum, chapter) => sum + (chapter.concepts[0]?.count ?? 0), 0),
  }));
}
