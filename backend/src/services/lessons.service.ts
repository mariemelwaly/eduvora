import { supabase } from "../lib/supabase";
import type {
  AiLessonPlan,
  Chapter,
  DocumentStatus,
  DocumentSummary,
  LessonsResponse,
  QuizQuestion,
} from "../types/lesson";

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
  changes: { status?: DocumentStatus; storage_path?: string },
): Promise<void> {
  const { error } = await supabase.from("documents").update(changes).eq("id", id);
  if (error) throw new Error(`Could not update document: ${error.message}`);
}

// Save the chapters and concepts that Gemini created.
export async function saveLessons(documentId: string, plan: AiLessonPlan): Promise<void> {
  // 1) Insert all chapters at once and get back their new ids.
  const { data: chapterRows, error: chapterError } = await supabase
    .from("chapters")
    .insert(
      plan.chapters.map((chapter, index) => ({
        document_id: documentId,
        title: chapter.title,
        position: index,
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
    })),
  );

  const { error: conceptError } = await supabase.from("concepts").insert(conceptRows);
  if (conceptError) throw new Error(`Could not save concepts: ${conceptError.message}`);
}

// Shape of the rows Supabase returns for the query below.
interface DocumentRow {
  id: string;
  file_name: string;
  status: DocumentStatus;
  created_at: string;
  chapters: {
    id: string;
    title: string;
    position: number;
    concepts: {
      id: string;
      title: string;
      summary: string;
      quiz: QuizQuestion[];
      position: number;
    }[];
  }[];
}

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

// Read a document with its chapters and concepts, in the JSON shape the frontend expects.
// Returns null if the document does not exist.
export async function getDocumentLessons(documentId: string): Promise<LessonsResponse | null> {
  const { data, error } = await supabase
    .from("documents")
    .select(
      "id, file_name, status, created_at, chapters(id, title, position, concepts(id, title, summary, quiz, position))",
    )
    .eq("id", documentId)
    .maybeSingle<DocumentRow>();

  if (error) throw new Error(`Could not load document: ${error.message}`);
  if (!data) return null;

  const chapters: Chapter[] = [...data.chapters].sort(byPosition).map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    concepts: [...chapter.concepts].sort(byPosition).map((concept) => ({
      id: concept.id,
      title: concept.title,
      summary: concept.summary,
      quiz: concept.quiz,
    })),
  }));

  return {
    documentId: data.id,
    fileName: data.file_name,
    status: data.status,
    createdAt: data.created_at,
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
