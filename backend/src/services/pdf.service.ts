import { PDFParse } from "pdf-parse";
import { HttpError } from "../middleware/errorHandler";

// About 25k words. Enough for a long chapter, and keeps us
// inside Gemini's free-tier limits.
export const MAX_TEXT_CHARS = 100_000;

// Fewer characters than this means the PDF is probably scanned images.
const MIN_TEXT_CHARS = 200;

export interface ExtractedText {
  text: string;
  pages: number;
  truncated: boolean;
}

export async function extractPdfText(file: Buffer): Promise<ExtractedText> {
  // Every real PDF starts with "%PDF".
  if (file.subarray(0, 4).toString() !== "%PDF") {
    throw new HttpError(400, "invalid_pdf", "This file is not a valid PDF");
  }

  // Give the parser its own copy, because it may take over (detach) the memory.
  const parser = new PDFParse({ data: new Uint8Array(file) });
  let raw: string;
  let pages: number;
  try {
    const result = await parser.getText();
    raw = result.text;
    pages = result.total;
  } catch {
    throw new HttpError(400, "invalid_pdf", "Could not read this PDF (it may be damaged or password-protected)");
  } finally {
    await parser.destroy();
  }

  // Clean up: remove page markers like "-- 1 of 3 --" and extra blank space.
  const text = raw
    .replace(/^-- \d+ of \d+ --$/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (text.length < MIN_TEXT_CHARS) {
    throw new HttpError(
      422,
      "no_text_found",
      "This PDF has almost no text we can read. It may be scanned images. Please upload a PDF with selectable text.",
    );
  }

  const truncated = text.length > MAX_TEXT_CHARS;
  return { text: truncated ? text.slice(0, MAX_TEXT_CHARS) : text, pages, truncated };
}
