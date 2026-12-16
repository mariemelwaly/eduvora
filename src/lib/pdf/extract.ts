import "server-only";
import { getDocumentProxy, getResolvedPDFJS } from "unpdf";
import { ARABIC, layoutPage, type Run } from "./layout";
import { structureDocument, type RawPage } from "./structure";
import type { PageStatus, PdfDocument } from "./types";

export type { PdfDocument } from "./types";

export class PdfReadError extends Error {
  /** Pages that are scanned pictures or unreadable (1-based), when known. */
  readonly pages: number[];
  constructor(
    readonly code: "unreadable_pdf" | "no_text_found",
    pages: number[] = [],
  ) {
    super(code);
    this.pages = pages;
  }
}

/** Fewer letters than this on a page means it has no usable text layer. */
const MIN_LETTERS_PER_PAGE = 25;
/** Pictures smaller than this (pixels) are icons/decoration, not figures. */
const MIN_FIGURE_PIXELS = 120 * 120;

/**
 * Reads a PDF into a structured document: per page its blocks (headings, paragraphs, lists,
 * tables, formulas, figure labels), status (text / scanned / empty / unreadable), number of
 * pictures and printed page label. Never throws for scans: they are reported per page.
 * Throws PdfReadError("unreadable_pdf") for broken or encrypted files.
 */
export async function extractPdfDocument(bytes: Uint8Array): Promise<PdfDocument> {
  const raw: RawPage[] = [];
  let arabicChars = 0;
  let latinChars = 0;
  try {
    const pdf = await getDocumentProxy(bytes);
    const { OPS } = await getResolvedPDFJS();
    const pages: Array<{ page: number; height: number; runs: Run[]; figures: number }> = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const { height } = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const runs: Run[] = [];
      for (const item of items) {
        if (!("str" in item) || item.str.length === 0) continue;
        const s = normalizeGlyphs(item.str);
        runs.push({ s, x: item.transform[4], y: item.transform[5], w: item.width, h: Math.abs(item.transform[3]) || 10, font: item.fontName });
        arabicChars += s.match(new RegExp(ARABIC, "g"))?.length ?? 0;
        latinChars += s.match(/[A-Za-zÀ-ɏ]/g)?.length ?? 0;
      }
      const ops = await page.getOperatorList();
      let figures = 0;
      ops.fnArray.forEach((fn, i) => {
        if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
          const [, w, h] = ops.argsArray[i] as [unknown, number, number];
          if (typeof w !== "number" || w * h >= MIN_FIGURE_PIXELS) figures++;
        }
      });
      pages.push({ page: p, height, runs, figures });
    }
    const rtl = arabicChars > latinChars;
    for (const p of pages) {
      const text = p.runs.map((r) => r.s).join("");
      raw.push({ page: p.page, height: p.height, lines: layoutPage(p.runs, rtl, p.height).map((l) => ({ ...l, text: cleanText(l.text) })), status: pageStatus(text, p.figures), figures: p.figures });
    }
    for (const p of raw) if (p.status !== "text") p.lines = [];
    return structureDocument(raw, rtl ? "rtl" : "ltr");
  } catch (e) {
    if (e instanceof PdfReadError) throw e;
    throw new PdfReadError("unreadable_pdf");
  }
}

/**
 * Page texts only (index 0 = page 1). Kept for callers that don't need the structure.
 * Throws PdfReadError("no_text_found") when no page has readable text (a scanned PDF).
 */
export async function extractPdfPages(bytes: Uint8Array): Promise<string[]> {
  const doc = await extractPdfDocument(bytes);
  assertReadable(doc);
  return doc.pages.map((p) => p.text);
}

/** Throws no_text_found (with the unreadable pages) when the document has no text at all. */
export function assertReadable(doc: PdfDocument) {
  if (!doc.pages.some((p) => p.status === "text")) {
    throw new PdfReadError("no_text_found", doc.pages.filter((p) => p.status !== "empty").map((p) => p.page));
  }
}

function pageStatus(text: string, figures: number): PageStatus {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters < MIN_LETTERS_PER_PAGE) return figures > 0 ? "scanned" : "empty";
  // Fonts without a Unicode map give private-use or control characters instead of letters.
  const junk = text.match(/[-�\u0000-\u0008\u000E-\u001F]/g)?.length ?? 0;
  return junk > text.length * 0.1 ? "unreadable" : "text";
}

/** Arabic presentation forms (contextual glyphs, lam-alef ligatures) → normal letters. */
function normalizeGlyphs(s: string) {
  return s.replace(/[ﭐ-﷿ﹰ-﻿]+/g, (m) => m.normalize("NFKC"));
}

function cleanText(text: string) {
  return (
    text
      .replace(/\u0000/g, "")
      // Arabic: drop diacritics (often misplaced by PDF fonts; text reads fine without them) and
      // unmapped-glyph markers next to Arabic letters.
      .replace(/[ً-ْ]/g, "")
      .replace(/(?<=[؀-ۿ]) ?#|# ?(?=[؀-ۿ])/g, "")
      // Lam-alef ligatures decoded in visual order by some fonts: "األ" → "الأ".
      .replace(/ا([أإآ])ل/g, "ال$1")
      .replace(/[ \t ]+/g, " ")
      .trim()
  );
}
