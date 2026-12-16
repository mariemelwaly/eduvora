/**
 * The structured document EDUVORA reads out of a PDF. Pages keep their 1-based PDF index
 * (the number every page reference uses); `label` is the page number printed on the page, if any.
 */

/** text: normal text page · scanned: pictures only (no text layer) · empty · unreadable: text whose font can't be decoded. */
export type PageStatus = "text" | "scanned" | "empty" | "unreadable";

/** cover / toc pages are kept but never turned into lessons. */
export type PageRole = "cover" | "toc" | "content";

export type BlockKind = "heading" | "paragraph" | "list" | "table" | "formula" | "figure" | "caption";

export type PdfBlock = {
  kind: BlockKind;
  page: number;
  /** Plain text of the block (a table: one row per line, cells separated by " | "). */
  text: string;
  /** Headings: 1 = chapter, 2 = section ("1.2 …"), 3 = minor heading ("Example 1"). */
  level?: 1 | 2 | 3;
  /** Lists: one entry per item, markers removed. */
  items?: string[];
  /** Tables: rows of cells. */
  rows?: string[][];
};

export type PdfPage = {
  page: number;
  label: string | null;
  status: PageStatus;
  role: PageRole;
  /** Pictures (raster images) on the page: their content is NOT in `text`. */
  figures: number;
  /** The page's text, serialized from its blocks (headers, footers and page numbers removed). */
  text: string;
  blocks: PdfBlock[];
};

export type PdfDocument = {
  pages: PdfPage[];
  /** Main writing direction of the document. */
  direction: "ltr" | "rtl";
};
