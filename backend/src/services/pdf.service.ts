import { HttpError } from "../middleware/errorHandler";
import { PdfReadError, extractPdfDocument } from "../lib/pdf/extract";
import type { PdfPage } from "../lib/pdf/types";

// The PDF reader in lib/pdf/ comes from the frontend team (Oum's "pdf-grounding" branch).
// It rebuilds lines from glyph positions, so Arabic reads in the right order, and it
// removes headers, footers and page numbers, page by page.

// About 25k words. Enough for a long chapter, and keeps us
// inside Gemini's free-tier limits. We cut on whole pages.
export const MAX_TEXT_CHARS = 100_000;

// Fewer characters than this means the PDF is probably scanned images.
const MIN_TEXT_CHARS = 200;

export interface ExtractedPdf {
  /** Text of every page (index 0 = page 1). Empty string for pages we could not read. */
  pages: string[];
  /** How many pages the PDF has. */
  pageCount: number;
  /** How many pages are sent to Gemini (fewer when the PDF is very long). */
  analyzedPages: number;
  truncated: boolean;
  /** The text for Gemini: every page inside <page number="N"> ... </page>. */
  text: string;
  /** Number of characters of real text (for the logs). */
  chars: number;
}

export async function extractPdf(file: Buffer): Promise<ExtractedPdf> {
  // Every real PDF starts with "%PDF".
  if (file.subarray(0, 4).toString() !== "%PDF") {
    throw new HttpError(400, "invalid_pdf", "This file is not a valid PDF");
  }

  let pages: PdfPage[];
  try {
    // Give the reader its own copy, because it may take over (detach) the memory.
    pages = (await extractPdfDocument(new Uint8Array(file))).pages;
  } catch (err) {
    if (err instanceof PdfReadError && err.code === "no_text_found") throw noText();
    throw new HttpError(400, "invalid_pdf", "Could not read this PDF (it may be damaged or password-protected)");
  }

  const texts = pages.map((p) => (p.status === "text" ? p.text : ""));
  const chars = texts.reduce((sum, t) => sum + t.length, 0);
  if (chars < MIN_TEXT_CHARS) throw noText();

  // Keep whole pages until we reach the limit.
  const tagged: string[] = [];
  let used = 0;
  for (const page of pages) {
    const body = texts[page.page - 1];
    if (tagged.length > 0 && used + body.length > MAX_TEXT_CHARS) break;
    tagged.push(`<page number="${page.page}"${pageNote(page)}>\n${body}\n</page>`);
    used += body.length;
  }

  return {
    pages: texts,
    pageCount: pages.length,
    analyzedPages: tagged.length,
    truncated: tagged.length < pages.length,
    text: tagged.join("\n"),
    chars,
  };
}

// A short hint for Gemini about pages that should not become lessons.
function pageNote(page: PdfPage): string {
  if (page.status === "scanned") return ' note="scanned page: no text"';
  if (page.status !== "text") return ' note="no readable text"';
  if (page.role === "toc") return ' note="table of contents: skip"';
  if (page.role === "cover") return ' note="cover page: skip"';
  return "";
}

function noText() {
  return new HttpError(
    422,
    "no_text_found",
    "This PDF has almost no text we can read. It may be scanned images. Please upload a PDF with selectable text.",
  );
}
