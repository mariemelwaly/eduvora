import "server-only";

/*
 * PAGE LAYOUT: pdf.js text runs → lines in reading order.
 *  - columns: a vertical gutter shared by several lines splits them into columns, read one after the other
 *  - lines: runs grouped by vertical overlap, so superscripts/subscripts stay on their line
 *  - super/subscripts: smaller runs above/below the baseline → "4²", "H₂O" (or ^(…)/_(…))
 *  - bidi: Arabic lines are read right-to-left, with Latin/number chunks kept left-to-right
 *  - stacked fractions: numerator / "x =" / denominator on three lines → "x = a / b"
 */

export type Run = { s: string; x: number; y: number; w: number; h: number; font: string };

export type Segment = { x0: number; x1: number; text: string };

export type Line = {
  text: string;
  x0: number;
  x1: number;
  /** Baseline (PDF units, from the bottom of the page). */
  y: number;
  /** Main font size of the line. */
  size: number;
  /** Font used by most characters. */
  font: string;
  rtl: boolean;
  /** Horizontal chunks separated by wide gaps (table cells). */
  segments: Segment[];
  /** Bounds of the column the line belongs to (whole text area for full-width lines). */
  colX0: number;
  colX1: number;
};

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
const LATIN = /[A-Za-zÀ-ɏͰ-Ͽ]/;
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", i: "ⁱ" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "+": "₊", "-": "₋", "−": "₋", "=": "₌", "(": "₍", ")": "₎" };

const toScript = (s: string, map: Record<string, string>, marker: "^" | "_") =>
  [...s].every((c) => map[c]) ? [...s].map((c) => map[c]).join("") : `${marker}(${s})`;

/* ----------------------------------------------------------------- lines */

const extent = (r: Run): [number, number] => [r.y - 0.25 * r.h, r.y + 0.75 * r.h];

function groupLines(runs: Run[]): Run[][] {
  const lines: Array<{ lo: number; hi: number; runs: Run[] }> = [];
  // Big runs first, so a line's extent is set by its main text, not by a superscript.
  for (const run of [...runs].sort((a, b) => b.h - a.h || b.y - a.y)) {
    const [lo, hi] = extent(run);
    let best: (typeof lines)[number] | null = null;
    let bestOverlap = 0;
    for (const line of lines) {
      const overlap = Math.min(hi, line.hi) - Math.max(lo, line.lo);
      const ratio = overlap / Math.min(hi - lo, line.hi - line.lo);
      if (ratio > 0.45 && ratio > bestOverlap) {
        best = line;
        bestOverlap = ratio;
      }
    }
    if (best) best.runs.push(run);
    else lines.push({ lo, hi, runs: [run] });
  }
  return lines.map((l) => l.runs);
}

const STRONG_LTR = /[A-Za-z\u00C0-\u024F\u0370-\u03FF]/;
const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<" };
const mirror = (s: string) => s.replace(/[()[\]{}<>]/g, (c) => MIRROR[c]);

/**
 * Visual → reading order (a small subset of the Unicode bidi algorithm, enough for course PDFs).
 * RTL lines are read right-to-left; a Latin/Greek letter starts a left-to-right chunk, which digits,
 * spaces and symbols continue only while more Latin follows (digits after Arabic text stay in
 * right-to-left order, as the bidi rules lay them out). Brackets outside chunks are mirrored.
 * LTR lines: the same with the roles swapped (Arabic chunks inside Latin text).
 */
function orderRuns(runs: Run[], rtl: boolean): Run[] {
  const center = (r: Run) => r.x + r.w / 2;
  const visual = [...runs].sort((a, b) => (rtl ? center(b) - center(a) : a.x - b.x));
  const opposite = (r: Run) => (rtl ? STRONG_LTR.test(r.s) && !ARABIC.test(r.s) : ARABIC.test(r.s));
  const strong = (r: Run) => STRONG_LTR.test(r.s) || ARABIC.test(r.s);
  const out: Run[] = [];
  let chunk: Run[] = [];
  const flush = () => {
    out.push(...chunk.reverse());
    chunk = [];
  };
  visual.forEach((r, i) => {
    if (opposite(r)) return chunk.push(r);
    if (chunk.length && !strong(r)) {
      const next = visual.slice(i + 1).find(strong);
      if (next && opposite(next)) return chunk.push(r);
    }
    flush();
    out.push(rtl && !strong(r) ? { ...r, s: mirror(r.s) } : r);
  });
  flush();
  return out;
}

/**
 * Some PDFs store a whole line of Arabic as ONE run and position its punctuation separately,
 * inside that run's box. Put such a mark back into the run's text at its proportional position,
 * snapped to the nearest word boundary.
 */
function absorbInnerPunctuation(input: Run[]): Run[] {
  const runs = input.map((r) => ({ ...r }));
  const hosts = runs.filter((r) => r.s.length > 3);
  return runs.filter((r) => {
    if (r.s.trim().length !== 1 || /[\p{L}\p{N}]/u.test(r.s)) return true;
    const c = r.x + r.w / 2;
    const host = hosts.find((h) => c > h.x + 2 && c < h.x + h.w - 2 && Math.abs(h.y - r.y) < h.h * 0.5);
    if (!host) return true;
    const fromStart = ARABIC.test(host.s) ? (host.x + host.w - c) / host.w : (c - host.x) / host.w;
    let k = Math.round(fromStart * host.s.length);
    const spaces = [...host.s.matchAll(/ /g)].map((m) => m.index);
    if (spaces.length) k = spaces.reduce((best, sp) => (Math.abs(sp - k) < Math.abs(best - k) ? sp : best));
    host.s = host.s.slice(0, k) + r.s.trim() + host.s.slice(k);
    return false;
  });
}

function buildLine(input: Run[], colX0: number, colX1: number, docRtl: boolean): Line {
  const runs = absorbInnerPunctuation(input);
  // Main size: the size carrying most characters.
  const bySize = new Map<number, number>();
  for (const r of runs) bySize.set(Math.round(r.h * 2) / 2, (bySize.get(Math.round(r.h * 2) / 2) ?? 0) + r.s.length);
  const size = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const main = runs.filter((r) => Math.abs(r.h - size) < 0.6);
  const base = main.length ? main.reduce((n, r) => n + r.y, 0) / main.length : runs[0].y;
  const all = runs.map((r) => r.s).join("");
  const arabic = all.match(new RegExp(ARABIC, "g"))?.length ?? 0;
  // In an Arabic document every line with Arabic in it is right-to-left (even "الحل: R = U / I").
  const rtl = docRtl ? arabic > 0 : arabic > (all.match(new RegExp(LATIN, "g"))?.length ?? 0);

  const ordered = orderRuns(runs, rtl);
  let text = "";
  let prev: Run | null = null;
  for (const r of ordered) {
    const small = r.h < size * 0.85;
    const kind = small && r.y - base > size * 0.2 ? "sup" : small && base - r.y > size * 0.1 ? "sub" : null;
    const piece = kind === "sup" ? toScript(r.s.trim(), SUP, "^") : kind === "sub" ? toScript(r.s.trim(), SUB, "_") : r.s;
    if (prev && !kind) {
      const gap = Math.max(r.x, prev.x) - Math.min(r.x + r.w, prev.x + prev.w);
      if (gap > Math.min(r.h, prev.h) * 0.15 && !/\s$/.test(text) && !/^\s/.test(piece)) text += " ";
    }
    text += piece;
    prev = r;
  }

  // Segments: chunks separated by gaps wider than a character (table cells).
  const segments: Segment[] = [];
  for (const r of [...runs].sort((a, b) => a.x - b.x)) {
    const last = segments[segments.length - 1];
    if (last && r.x - last.x1 < Math.max(size * 0.9, 8)) {
      last.text += (r.x - last.x1 > size * 0.15 ? " " : "") + r.s;
      last.x1 = Math.max(last.x1, r.x + r.w);
    } else segments.push({ x0: r.x, x1: r.x + r.w, text: r.s });
  }
  for (const s of segments) s.text = s.text.replace(/\s+/g, " ").trim();
  if (rtl) segments.reverse();

  const fonts = new Map<string, number>();
  for (const r of runs) fonts.set(r.font, (fonts.get(r.font) ?? 0) + r.s.length);
  return {
    text: text.replace(/\s+/g, " ").trim(),
    x0: Math.min(...runs.map((r) => r.x)),
    x1: Math.max(...runs.map((r) => r.x + r.w)),
    y: base,
    size,
    font: [...fonts.entries()].sort((a, b) => b[1] - a[1])[0][0],
    rtl,
    segments: segments.filter((s) => s.text),
    colX0,
    colX1,
  };
}

/* --------------------------------------------------------------- columns */

type Region = { top: number; bottom: number; gutter: number };

/** Finds two-column regions: lines sharing a gutter, with real paragraph text on both sides. */
function findColumnRegions(coarse: Run[][], x0: number, x1: number): Region[] {
  const width = x1 - x0;
  if (width < 200) return [];
  const rows = coarse
    .map((runs) => ({
      y: Math.max(...runs.map((r) => r.y)),
      lo: Math.min(...runs.map((r) => r.y)),
      spans: runs.map((r) => [r.x, r.x + r.w] as [number, number]).sort((a, b) => a[0] - b[0]),
      size: Math.max(...runs.map((r) => r.h)),
    }))
    .sort((a, b) => b.y - a.y);

  let best: { x: number; regions: Region[]; score: number } | null = null;
  for (let x = x0 + width * 0.3; x <= x0 + width * 0.7; x += 2) {
    const crosses = (row: (typeof rows)[number]) => row.spans.some(([a, b]) => a < x - 3 && b > x + 3);
    const left = (row: (typeof rows)[number]) => row.spans.filter(([, b]) => b <= x).reduce((n, [a, b]) => n + (b - a), 0);
    const right = (row: (typeof rows)[number]) => row.spans.filter(([a]) => a >= x).reduce((n, [a, b]) => n + (b - a), 0);
    const regions: Region[] = [];
    let score = 0;
    let start = -1;
    let twoSided = 0;
    const close = (end: number) => {
      // Paragraph columns are full of text; table rows (narrow cells) are not.
      if (start >= 0 && twoSided >= 3 && band >= Math.max(10, rows[start].size * 0.8)) {
        regions.push({ top: rows[start].y + rows[start].size, bottom: rows[end].lo - 1, gutter: x });
        score += twoSided;
      }
      start = -1;
      twoSided = 0;
    };
    let band = Infinity;
    rows.forEach((row, i) => {
      if (crosses(row)) return close(i - 1);
      if (start < 0) {
        start = i;
        band = Infinity;
      }
      if (left(row) > (x - x0) * 0.55 && right(row) > (x1 - x) * 0.55) {
        // The free band around x on this line: from the end of its left text to the start of its right text.
        const leftEnd = Math.max(...row.spans.filter(([, b]) => b <= x + 3).map(([, b]) => b));
        const rightStart = Math.min(...row.spans.filter(([a]) => a >= x - 3).map(([a]) => a));
        band = Math.min(band, rightStart - leftEnd);
        twoSided++;
      }
    });
    close(rows.length - 1);
    if (score > 0 && (!best || score > best.score)) best = { x, regions, score };
  }
  return best?.regions ?? [];
}

/* ------------------------------------------------------------- fractions */

/** numerator / "x =" / denominator stacked on three lines → one line "x = a / b". */
function joinStackedFractions(lines: Line[]): Line[] {
  const out: Line[] = [];
  for (let i = 0; i < lines.length; i++) {
    const [a, b, c] = [lines[i], lines[i + 1], lines[i + 2]];
    const overlaps = (p: Line, q: Line) => Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.5 * Math.min(p.x1 - p.x0, q.x1 - q.x0);
    if (
      a && b && c &&
      /=\s*$/.test(b.text) &&
      a.text.length <= 25 && c.text.length <= 25 &&
      overlaps(a, c) &&
      a.x0 >= b.x1 - 4 && c.x0 >= b.x1 - 4 &&
      a.y - c.y < 3.2 * b.size
    ) {
      const wrap = (t: string) => (/[\s+−\-]/.test(t.trim()) ? `(${t.trim()})` : t.trim());
      out.push({ ...b, text: `${b.text} ${wrap(a.text)} / ${wrap(c.text)}`, x1: Math.max(a.x1, c.x1) });
      i += 2;
    } else if (
      // Denominator on the same line as "x =": numerator just above, over the part after "=".
      a && b &&
      a.text.length <= 25 && !a.text.includes("=") && /^[^=]{1,30}=\s*\S.{0,25}$/.test(b.text) &&
      a.x0 >= b.x0 + ((b.x1 - b.x0) * (b.text.indexOf("=") + 1)) / b.text.length - 6 &&
      a.x1 - a.x0 < (b.x1 - b.x0) * 1.5 &&
      a.y > b.y && a.y - b.y < b.size * 1.6
    ) {
      const at = b.text.lastIndexOf("=");
      const wrap = (t: string) => (/[\s+−\-]/.test(t.trim()) ? `(${t.trim()})` : t.trim());
      out.push({ ...b, text: `${b.text.slice(0, at + 1)} ${wrap(a.text)} / ${wrap(b.text.slice(at + 1))}` });
      i += 1;
    } else out.push(a);
  }
  return out;
}

/* ----------------------------------------------------------------- page */

/** All lines of one page, in reading order. */
export function layoutPage(runs: Run[], docRtl: boolean, pageHeight: number): Line[] {
  const visible = runs.filter((r) => r.s.trim() !== "");
  if (visible.length === 0) return [];
  const x0 = Math.min(...visible.map((r) => r.x));
  const x1 = Math.max(...visible.map((r) => r.x + r.w));
  // Headers and footers never belong to a column.
  const body = visible.filter((r) => r.y < pageHeight * 0.89 && r.y > pageHeight * 0.11);
  const regions = findColumnRegions(groupLines(body), x0, x1);

  type Part = { y: number; lines: Line[] };
  const parts: Part[] = [];
  const inRegion = (r: Run) => (body.includes(r) ? regions.find((g) => r.y <= g.top && r.y >= g.bottom) : undefined);
  const full = visible.filter((r) => !inRegion(r));
  for (const runsOfLine of groupLines(full)) parts.push({ y: Math.max(...runsOfLine.map((r) => r.y)), lines: [buildLine(runsOfLine, x0, x1, docRtl)] });
  for (const g of regions) {
    const mine = visible.filter((r) => inRegion(r) === g);
    const side = (left: boolean) =>
      groupLines(mine.filter((r) => (r.x + r.w / 2 < g.gutter) === left))
        .map((l) => buildLine(l, left ? x0 : g.gutter, left ? g.gutter : x1, docRtl))
        .sort((a, b) => b.y - a.y);
    const [first, second] = docRtl ? [side(false), side(true)] : [side(true), side(false)];
    parts.push({ y: g.top, lines: [...first, ...second] });
  }
  parts.sort((a, b) => b.y - a.y);
  return joinStackedFractions(parts.flatMap((p) => p.lines));
}

export { ARABIC };
