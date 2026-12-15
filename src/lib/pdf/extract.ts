import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

export class PdfReadError extends Error {
  constructor(readonly code: "unreadable_pdf" | "no_text_found") {
    super(code);
  }
}

/** Below this many characters per page on average, the PDF is almost certainly scanned images. */
const MIN_CHARS_PER_PAGE = 40;

/**
 * Extracts the text of every page (index 0 = page 1), so concepts can point back to their pages.
 * Throws PdfReadError("unreadable_pdf") for broken/encrypted files and ("no_text_found") for scans.
 */
export async function extractPdfPages(bytes: Uint8Array): Promise<string[]> {
  let pages: string[];
  try {
    const pdf = await getDocumentProxy(bytes);
    ({ text: pages } = await extractText(pdf, { mergePages: false }));
  } catch {
    throw new PdfReadError("unreadable_pdf");
  }
  const cleaned = pages.map(cleanPageText);
  const total = cleaned.reduce((n, p) => n + p.length, 0);
  if (cleaned.length === 0 || total / cleaned.length < MIN_CHARS_PER_PAGE) throw new PdfReadError("no_text_found");
  return cleaned;
}

function cleanPageText(text: string) {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
