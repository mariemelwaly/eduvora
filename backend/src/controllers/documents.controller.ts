import type { Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../middleware/errorHandler";
import { extractPdf } from "../services/pdf.service";
import { cleanPlan } from "../services/lessonCleaner";
import { uploadPdfToStorage } from "../services/storage.service";
import { generateLessons } from "../services/gemini.service";
import { LESSON_LANGUAGES, type LessonLanguage } from "../prompts/lessonPrompt";
import {
  createDocument,
  getDocumentLessons,
  listDocuments,
  saveLessons,
  updateDocument,
} from "../services/lessons.service";

// Optional form field "language" = "en" | "fr" | "ar". Anything else is ignored.
function readLanguage(value: unknown): LessonLanguage | undefined {
  return typeof value === "string" && value in LESSON_LANGUAGES ? (value as LessonLanguage) : undefined;
}

// POST /api/documents  (form-data: "file" = the PDF, optional "language")
// The full flow: read PDF -> save file -> ask Gemini -> save lessons -> return JSON.
export async function uploadDocument(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw new HttpError(400, "no_file", 'Please upload a PDF in the form field "file"');
  const language = readLanguage(req.body?.language);

  // 1) Read the text first. If the PDF is bad, we stop before saving anything.
  const pdf = await extractPdf(file.buffer);
  console.log(
    `PDF "${file.originalname}": ${pdf.pageCount} pages, ${pdf.chars} chars` +
      (pdf.truncated ? ` (only the first ${pdf.analyzedPages} pages are analyzed)` : "") +
      (language ? `, lessons in ${language}` : ""),
  );

  // 2) Create the document row (status = "processing").
  const documentId = await createDocument(file.originalname);

  try {
    // 3) Keep the original PDF in Supabase Storage.
    const storagePath = await uploadPdfToStorage(documentId, file.buffer);
    await updateDocument(documentId, { storage_path: storagePath, page_count: pdf.pageCount });

    // 4) Ask Gemini to build chapters, concepts, step-by-step lessons and quizzes,
    //    then clean the answer (pages, activities, quotes checked against the PDF).
    const plan = cleanPlan(await generateLessons(pdf.text, language), pdf.pages);

    // 5) Save the lessons and mark the document as ready.
    await saveLessons(documentId, plan);
    await updateDocument(documentId, { status: "ready" });
  } catch (err) {
    // Mark it as failed so we know what happened, then let the error handler answer.
    await updateDocument(documentId, { status: "failed" }).catch(() => {});
    throw err;
  }

  // 6) Read everything back (with the new ids) and send it to the frontend.
  const lessons = await getDocumentLessons(documentId);
  res.status(201).json(lessons);
}

// GET /api/documents  -> list of all documents (newest first)
export async function listAllDocuments(_req: Request, res: Response) {
  res.json({ documents: await listDocuments() });
}

// GET /api/documents/:id
export async function getDocument(req: Request, res: Response) {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new HttpError(404, "not_found", "Document not found");

  const lessons = await getDocumentLessons(id.data);
  if (!lessons) throw new HttpError(404, "not_found", "Document not found");

  res.json(lessons);
}
