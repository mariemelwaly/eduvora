import "server-only";
import type { Line } from "./layout";
import type { BlockKind, PageRole, PageStatus, PdfBlock, PdfDocument, PdfPage } from "./types";

/*
 * DOCUMENT STRUCTURE: lines in reading order → blocks per page.
 *  - running headers/footers and page numbers are removed (the printed number becomes `label`)
 *  - cover and table-of-contents pages are recognised
 *  - blocks: headings (with level), paragraphs, lists, tables (cells kept), formulas,
 *    figure labels and captions
 */

export type RawPage = { page: number; height: number; lines: Line[]; status: PageStatus; figures: number };

const CHAPTER_RE = /^(chapter|chapitre|unit|unité|part|partie|module|lesson|leçon|الفصل|الوحدة|الباب|الدرس)(?![\p{L}])/iu;
const NUMBERED_RE = /^(\d{1,2}(\.\d{1,2}){0,3}|[IVX]{1,4})[.)]?\s+\p{L}/u;
const LIST_RE = /^(\d{1,2}[.)]|[•●▪◦‣*–-]|[a-z][.)])\s+(?=\S)/u;
const CAPTION_RE = /^(figure|fig\.|tableau|table|graphique|schéma|diagramme|شكل|جدول|رسم)\s*\d*\s*[—–\-:.]/iu;
const PAGE_NUMBER_RE = /^(?:[—–\-\s]*)(?:page|p\.|صفحة)?\s*([0-9٠-٩]{1,4}|[ivxlc]{1,6})(?:\s*(?:\/|of|sur|من)\s*[0-9٠-٩]{1,4})?(?:[—–\-\s]*)$/iu;
const TOC_LINE_RE = /(\.{4,}|…{2,}|\s{3,})\s*[0-9٠-٩]{1,4}$|\s[0-9٠-٩]{1,4}$/u;
const FORMULA_CHARS = /[=√∑∫≤≥≈±×÷∞≠²³⁴ⁿ₀₁₂]/;

const arabicDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
const key = (s: string) => arabicDigits(s).toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean);
const endsSentence = (s: string) => /[.!?؟:;،؛,]$/.test(s.trim());

/* --------------------------------------------------- headers and footers */

function stripPageFurniture(pages: RawPage[], body: number) {
  const textPages = pages.filter((p) => p.lines.length > 0);
  const zoneOf = (p: RawPage, l: Line) => (l.y > p.height * 0.89 ? "top" : l.y < p.height * 0.11 ? "bottom" : null);
  const counts = new Map<string, Set<number>>();
  for (const p of textPages)
    for (const l of p.lines) {
      const zone = zoneOf(p, l);
      if (zone) counts.set(`${zone}:${key(l.text)}`, (counts.get(`${zone}:${key(l.text)}`) ?? new Set()).add(p.page));
    }
  const isRepeated = (k: string) => {
    const n = counts.get(k)?.size ?? 0;
    return n >= 2 && n >= textPages.length * 0.4;
  };
  const confirmed = [...counts.keys()].filter(isRepeated);
  // Running headers vary a little ("MATH 2 · Chapitre 1" / "MATH 2 · Exercices"): a shared prefix counts.
  const repeated = (zone: string, l: Line) => {
    if (l.size > body * 1.05) return false; // a real heading at the top of a page is not furniture
    const k = `${zone}:${key(l.text)}`;
    if (isRepeated(k)) return true;
    return confirmed.some((c) => c.startsWith(`${zone}:`) && commonPrefix(c, k) >= zone.length + 1 + 6);
  };
  return pages.map((p) => {
    let label: string | null = null;
    const lines = p.lines.filter((l) => {
      const zone = zoneOf(p, l);
      if (!zone) return true;
      const number = l.text.match(PAGE_NUMBER_RE);
      if (number) {
        label = arabicDigits(number[1]);
        return false;
      }
      return !repeated(zone, l);
    });
    return { ...p, lines, label };
  });
}

const commonPrefix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
};

/* ---------------------------------------------------------------- blocks */

type Stats = { body: number; bodyFont: string; spacing: number };

function documentStats(pages: RawPage[]): Stats {
  const sizes = new Map<number, number>();
  const fonts = new Map<string, number>();
  const gaps: number[] = [];
  for (const p of pages) {
    p.lines.forEach((l, i) => {
      sizes.set(l.size, (sizes.get(l.size) ?? 0) + l.text.length);
      fonts.set(l.font, (fonts.get(l.font) ?? 0) + l.text.length);
      const next = p.lines[i + 1];
      if (next && next.colX0 === l.colX0 && l.y > next.y) gaps.push(l.y - next.y);
    });
  }
  const top = <K,>(m: Map<K, number>, fallback: K) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;
  const body = top(sizes, 12);
  gaps.sort((a, b) => a - b);
  return { body, bodyFont: top(fonts, ""), spacing: gaps[Math.floor(gaps.length / 2)] ?? body * 1.4 };
}

function headingLevel(l: Line, s: Stats): 1 | 2 | 3 | null {
  const t = l.text.trim();
  if (t.length < 2 || t.length > 90 || words(t).length > 12 || endsSentence(t) || !/\p{L}/u.test(t)) return null;
  if (l.size < s.body * 0.95) return null;
  if (FORMULA_CHARS.test(t) && (t.match(/\p{L}{4,}/gu) ?? []).length <= 1) return null;
  if (LIST_RE.test(t) && !NUMBERED_RE.test(t)) return null;
  const bigger = l.size >= s.body * 1.15;
  const distinct = l.font !== s.bodyFont;
  const numbered = NUMBERED_RE.test(t) && !/^\d{1,2}[.)]\s/.test(t);
  if (!bigger && !distinct && !CHAPTER_RE.test(t)) return null;
  if (CHAPTER_RE.test(t) || l.size >= s.body * 1.25) return 1;
  if (numbered || bigger) return 2;
  return 3;
}

function isFormula(l: Line): boolean {
  const t = l.text;
  if (!FORMULA_CHARS.test(t)) return false;
  const longWords = (t.match(/\p{L}{4,}/gu) ?? []).length;
  const centred = Math.abs((l.x0 + l.x1) / 2 - (l.colX0 + l.colX1) / 2) < (l.colX1 - l.colX0) * 0.1 && l.x1 - l.x0 < (l.colX1 - l.colX0) * 0.8;
  return longWords <= 2 || (centred && /=/.test(t) && words(t).length <= 14);
}

/** Runs of lines whose cells line up in shared column bands → tables. */
function findTables(lines: Line[], s: Stats): Map<number, { end: number; rows: string[][] }> {
  const tables = new Map<number, { end: number; rows: string[][] }>();
  let i = 0;
  while (i < lines.length) {
    if (lines[i].segments.length < 2) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < lines.length && lines[j + 1].segments.length >= 1 && lines[j + 1].colX0 === lines[i].colX0 && lines[j].y - lines[j + 1].y < s.spacing * 2.6) {
      const next = lines[j + 1];
      // A caption or a sentence under the table ends it.
      if (next.segments.length < 2 && (CAPTION_RE.test(next.text) || endsSentence(next.text) || next.x1 - next.x0 > (lines[i].colX1 - lines[i].colX0) * 0.6)) break;
      j++;
    }
    const cand = lines.slice(i, j + 1);
    // Column bands: merged x-intervals of every cell.
    const spans = cand.flatMap((l) => l.segments.map((g) => [g.x0, g.x1] as [number, number])).sort((a, b) => a[0] - b[0]);
    const bands: Array<[number, number]> = [];
    for (const [a, b] of spans) {
      const last = bands[bands.length - 1];
      if (last && a <= last[1] + 2) last[1] = Math.max(last[1], b);
      else bands.push([a, b]);
    }
    const bandOf = (g: { x0: number; x1: number }) => bands.findIndex(([a, b]) => g.x0 >= a - 1 && g.x1 <= b + 1);
    const multi = cand.filter((l) => new Set(l.segments.map(bandOf)).size >= 2).length;
    if (cand.length >= 3 && bands.length >= 2 && bands.length <= 8 && multi >= cand.length * 0.6) {
      const rows: string[][] = [];
      for (const l of cand) {
        const cells = bands.map(() => "");
        for (const g of l.segments) {
          const b = bandOf(g);
          if (b >= 0) cells[b] = (cells[b] ? `${cells[b]} ` : "") + g.text;
        }
        const filled = cells.filter(Boolean).length;
        // A wrapped cell continues the previous row.
        if (rows.length > 0 && filled < Math.min(2, bands.length) && lines[i].rtl === l.rtl) {
          cells.forEach((c, k) => c && (rows[rows.length - 1][k] = `${rows[rows.length - 1][k]} ${c}`.trim()));
        } else rows.push(cells);
      }
      if (lines[i].rtl) rows.forEach((r) => r.reverse());
      tables.set(i, { end: j, rows });
      i = j + 1;
    } else i++;
  }
  return tables;
}

function pageBlocks(page: number, lines: Line[], s: Stats): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  const tables = findTables(lines, s);
  const push = (kind: BlockKind, text: string, extra: Partial<PdfBlock> = {}) => blocks.push({ kind, page, text, ...extra });
  let para: Line[] = [];
  const flush = () => {
    if (para.length === 0) return;
    let text = "";
    for (const l of para) text = text.endsWith("-") && /^\p{Ll}/u.test(l.text) ? text + l.text : `${text} ${l.text}`;
    push("paragraph", text.trim());
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const table = tables.get(i);
    if (table) {
      flush();
      push("table", table.rows.map((r) => r.join(" | ")).join("\n"), { rows: table.rows });
      i = table.end;
      continue;
    }
    const level = headingLevel(l, s);
    if (level) {
      flush();
      push("heading", l.text, { level });
      continue;
    }
    if (CAPTION_RE.test(l.text)) {
      flush();
      push("caption", l.text);
      continue;
    }
    // Figure labels: short, smaller-than-body lines (chart axes, legends).
    if (l.size < s.body * 0.9 && words(l.text).length <= 6 && !endsSentence(l.text)) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.kind === "figure") last.text += ` · ${l.text}`;
      else push("figure", l.text);
      continue;
    }
    // A formula-looking line that continues an unfinished sentence ("… = 1/2 ×" / "1/2 = 1/4.") stays in it.
    const open = para.length > 0 && !endsSentence(para[para.length - 1].text) && Math.abs(l.x0 - para[para.length - 1].colX0) < l.size * 1.5;
    if (!open && isFormula(l)) {
      flush();
      push("formula", l.text);
      continue;
    }
    const marker = l.text.match(LIST_RE);
    if (marker && !NUMBERED_RE.test(l.text.replace(LIST_RE, "")) && !/^(exercise|exercice|exercício|problem|problème|تمرين)/i.test(l.text)) {
      flush();
      const last = blocks[blocks.length - 1];
      const item = l.text.slice(marker[0].length).trim();
      if (last?.kind === "list") last.items!.push(item);
      else push("list", "", { items: [item] });
      continue;
    }
    const prev = para[para.length - 1] ?? null;
    const lastBlock = blocks[blocks.length - 1];
    // A wrapped list item continues on the next (indented) line.
    if (!prev && lastBlock?.kind === "list" && i > 0 && lines[i - 1].y - l.y < s.spacing * 1.3 && !endsSentence(lastBlock.items![lastBlock.items!.length - 1]) ) {
      lastBlock.items![lastBlock.items!.length - 1] += ` ${l.text}`;
      continue;
    }
    if (prev) {
      const gap = prev.y - l.y;
      const newColumn = l.colX0 !== prev.colX0 || gap < 0;
      const shortPrev = prev.x1 - prev.x0 < (prev.colX1 - prev.colX0) * 0.8;
      if (newColumn ? endsSentence(prev.text) : gap > s.spacing * 1.45 || (endsSentence(prev.text) && shortPrev)) flush();
    }
    para.push(l);
  }
  flush();
  for (const b of blocks) if (b.kind === "list") b.text = b.items!.map((it, k) => `${k + 1}. ${it}`).join("\n");
  return blocks;
}

/* ------------------------------------------------------------------ roles */

function pageRole(index: number, blocks: PdfBlock[]): PageRole {
  const lines = blocks.flatMap((b) => (b.kind === "paragraph" ? b.text.split(/(?<=[.!?])\s+/) : b.text.split("\n")));
  const tocLines = lines.filter((l) => TOC_LINE_RE.test(l.trim()) && /\.{4,}|…{2,}/.test(l)).length;
  if (tocLines >= 2 && tocLines >= lines.length * 0.4) return "toc";
  const wordsCount = blocks.reduce((n, b) => n + words(b.text).length, 0);
  if (index === 0 && wordsCount < 40 && !blocks.some((b) => b.kind === "paragraph" && /[.!?]$/.test(b.text) && words(b.text).length > 12)) return "cover";
  return "content";
}

/* ----------------------------------------------------------------- serialize */

export function blocksToText(blocks: PdfBlock[]): string {
  return blocks
    .map((b) => {
      if (b.kind === "figure") return `[figure: ${b.text}]`;
      return b.text;
    })
    .join("\n");
}

export function structureDocument(raw: RawPage[], direction: "ltr" | "rtl"): PdfDocument {
  const pages = stripPageFurniture(raw, documentStats(raw).body);
  const stats = documentStats(pages);
  const out: PdfPage[] = pages.map((p, index) => {
    const blocks = pageBlocks(p.page, p.lines, stats);
    return {
      page: p.page,
      label: p.label,
      status: p.status,
      role: p.status === "text" ? pageRole(index, blocks) : "content",
      figures: p.figures,
      text: blocksToText(blocks),
      blocks,
    };
  });
  return { pages: out, direction };
}
