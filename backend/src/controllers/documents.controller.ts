import type { Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../middleware/errorHandler";
import { extractPdfText } from "../services/pdf.service";
import { uploadPdfToStorage } from "../services/storage.service";
import { generateLessons } from "../services/gemini.service";
import {
  createDocument,
  getDocumentLessons,
  saveLessons,
  updateDocument,
} from "../services/lessons.service";

// POST /api/documents  (form-data, field "file" = the PDF)
// The full flow: read PDF -> save file -> ask Gemini -> save lessons -> return JSON.
export async function uploadDocument(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw new HttpError(400, 'Please upload a PDF in the form field "file"');

  // 1) Read the text first. If the PDF is bad, we stop before saving anything.
  const { text, pages, truncated } = await extractPdfText(file.buffer);
  console.log(`PDF "${file.originalname}": ${pages} pages, ${text.length} chars${truncated ? " (truncated)" : ""}`);

  // 2) Create the document row (status = "processing").
  const documentId = await createDocument(file.originalname);

  try {
    // 3) Keep the original PDF in Supabase Storage.
    const storagePath = await uploadPdfToStorage(documentId, file.buffer);
    await updateDocument(documentId, { storage_path: storagePath });

    // 4) Ask Gemini to build chapters, concepts and quizzes.
    const plan = await generateLessons(text);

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

// GET /api/documents/:id
export async function getDocument(req: Request, res: Response) {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new HttpError(404, "Document not found");

  const lessons = await getDocumentLessons(id.data);
  if (!lessons) throw new HttpError(404, "Document not found");

  res.json(lessons);
}
