import "server-only";
import { getDocumentProxy } from "unpdf";

export class PdfReadError extends Error {
  constructor(readonly code: "unreadable_pdf" | "no_text_found") {
    super(code);
  }
}

/** Below this many characters per page on average, the PDF is almost certainly scanned images. */
const MIN_CHARS_PER_PAGE = 40;

type Run = { s: string; x: number; y: number; w: number; h: number };

/**
 * Extracts the text of every page (index 0 = page 1), so concepts can point back to their pages.
 * Lines are rebuilt from glyph positions (pdf.js returns right-to-left runs in visual order, which
 * scrambles Arabic): runs are grouped by baseline, then ordered right-to-left on Arabic lines.
 * Throws PdfReadError("unreadable_pdf") for broken/encrypted files and ("no_text_found") for scans.
 */
export async function extractPdfPages(bytes: Uint8Array): Promise<string[]> {
  const pages: string[] = [];
  try {
    const pdf = await getDocumentProxy(bytes);
    for (let p = 1; p <= pdf.numPages; p++) {
      const { items } = await (await pdf.getPage(p)).getTextContent();
      const runs: Run[] = [];
      for (const item of items) {
        if (!("str" in item) || item.str.length === 0) continue;
        runs.push({ s: item.str, x: item.transform[4], y: item.transform[5], w: item.width, h: Math.abs(item.transform[3]) || 10 });
      }
      pages.push(cleanPageText(toLines(runs)));
    }
  } catch {
    throw new PdfReadError("unreadable_pdf");
  }
  const total = pages.reduce((n, p) => n + p.length, 0);
  if (pages.length === 0 || total / pages.length < MIN_CHARS_PER_PAGE) throw new PdfReadError("no_text_found");
  return pages;
}

function toLines(runs: Run[]) {
  const lines: Array<{ y: number; h: number; runs: Run[] }> = [];
  for (const run of [...runs].sort((a, b) => b.y - a.y)) {
    const line = lines.find((l) => Math.abs(l.y - run.y) < l.h * 0.5);
    if (line) line.runs.push(run);
    else lines.push({ y: run.y, h: run.h, runs: [run] });
  }
  return lines
    .map((line) => {
      const all = line.runs.map((r) => r.s).join("");
      const rtl = (all.match(/[֐-ࣿ]/g)?.length ?? 0) > (all.match(/[A-Za-zÀ-ɏ]/g)?.length ?? 0);
      const sorted = [...line.runs].sort((a, b) => (rtl ? b.x + b.w - (a.x + a.w) : a.x - b.x));
      let out = "";
      let prev: Run | null = null;
      for (const run of sorted) {
        if (prev) {
          const gap = rtl ? prev.x - (run.x + run.w) : run.x - (prev.x + prev.w);
          if (gap > run.h * 0.15 && !out.endsWith(" ") && !run.s.startsWith(" ")) out += " ";
        }
        out += run.s;
        prev = run;
      }
      return out;
    })
    .join("\n");
}

function cleanPageText(text: string) {
  return (
    text
      .replace(/\u0000/g, "")
      // Arabic: drop diacritics (often misplaced by PDF fonts; text reads fine without them),
      // unmapped-glyph markers next to Arabic letters, and the reversed hamza lam-alef ligature.
      .replace(/[ً-ْ]/g, "")
      .replace(/(?<=[؀-ۿ]) ?#|# ?(?=[؀-ۿ])/g, "")
      .replace(/ا([أإآ])ل/g, "ال$1")
      .replace(/[ \t ]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}
