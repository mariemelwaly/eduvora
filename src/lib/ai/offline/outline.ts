import "server-only";
import type { PdfBlock, PdfDocument } from "@/lib/pdf/types";
import { EXAMPLE_HEAD, PRACTICE_HEAD, SOLUTIONS_HEAD, headingTitle } from "./text";

/*
 * OUTLINE: the document's blocks → chapters (level-1 headings), their sections (level-2/3
 * headings), worked examples, and practice sections (exercises + solutions).
 * Nothing is dropped silently: cover, contents, unreadable pages and pictures are listed in `skipped`.
 */

export type Section = { title: string | null; kind: "topic" | "example"; blocks: PdfBlock[] };
export type OutlineChapter = { title: string; sections: Section[] };
export type Practice = { title: string; exercises: PdfBlock[]; solutions: PdfBlock[] };
export type Skipped = { title: string; pages: number[]; reason: "cover" | "toc" | "scanned" | "unreadable" | "figure" | "not_analyzed" };
export type Outline = { chapters: OutlineChapter[]; practice: Practice[]; skipped: Skipped[] };

export function buildOutline(doc: PdfDocument, courseTitle: string): Outline {
  const skipped: Skipped[] = [];
  const blocks: PdfBlock[] = [];
  for (const p of doc.pages) {
    if (p.status === "scanned" || p.status === "unreadable") {
      skipped.push({ title: "", pages: [p.page], reason: p.status });
      continue;
    }
    if (p.figures > 0) skipped.push({ title: "", pages: [p.page], reason: "figure" });
    if (p.role !== "content") {
      if (p.status === "text") skipped.push({ title: p.blocks.find((b) => b.kind === "heading")?.text ?? "", pages: [p.page], reason: p.role });
      continue;
    }
    blocks.push(...p.blocks.filter((b) => b.kind !== "figure" && b.kind !== "caption"));
  }

  // Chapter level: level-1 headings; without any, numbered level-2 headings; else the whole document.
  const level1 = blocks.filter((b) => b.kind === "heading" && b.level === 1);
  const chapterLevel = level1.length >= 1 ? 1 : blocks.filter((b) => b.kind === "heading" && b.level === 2).length >= 2 ? 2 : 0;

  type Group = { title: string; blocks: PdfBlock[] };
  const groups: Group[] = [];
  let current: Group | null = null;
  for (const b of blocks) {
    if (b.kind === "heading" && chapterLevel > 0 && b.level === chapterLevel) {
      current = { title: b.text, blocks: [] };
      groups.push(current);
      continue;
    }
    if (!current) {
      // Text before the first chapter heading: its own chapter if it has real content.
      current = { title: courseTitle, blocks: [] };
      groups.push(current);
    }
    current.blocks.push(b);
  }

  const chapters: OutlineChapter[] = [];
  const practice: Practice[] = [];
  for (const g of groups) {
    const hasText = g.blocks.some((b) => b.kind !== "heading" && b.text.split(/\s+/).length >= 6);
    if (!hasText) continue;
    if (PRACTICE_HEAD.test(headingTitle(g.title)) || PRACTICE_HEAD.test(g.title)) {
      const at = g.blocks.findIndex((b) => b.kind === "heading" && SOLUTIONS_HEAD.test(headingTitle(b.text)));
      practice.push({
        title: headingTitle(g.title),
        exercises: (at === -1 ? g.blocks : g.blocks.slice(0, at)).filter((b) => b.kind !== "heading"),
        solutions: at === -1 ? [] : g.blocks.slice(at + 1).filter((b) => b.kind !== "heading"),
      });
      continue;
    }
    const sections: Section[] = [{ title: null, kind: "topic", blocks: [] }];
    for (const b of g.blocks) {
      if (b.kind === "heading") {
        const title = headingTitle(b.text);
        if (SOLUTIONS_HEAD.test(title)) continue;
        sections.push({ title, kind: EXAMPLE_HEAD.test(title) || EXAMPLE_HEAD.test(b.text) ? "example" : "topic", blocks: [] });
        continue;
      }
      sections[sections.length - 1].blocks.push(b);
    }
    chapters.push({ title: headingTitle(g.title), sections: sections.filter((s) => s.blocks.length > 0) });
  }
  return { chapters, practice, skipped };
}
