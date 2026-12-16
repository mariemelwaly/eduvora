import "server-only";
import { suggestedActivity } from "@/features/progress/suggestedActivity";
import type { PdfDocument } from "@/lib/pdf/types";
import { MAX_CHAPTERS, MAX_CONCEPTS_PER_CHAPTER, type AnalysisInput, type AnalysisResult, type CoverageNote, type DraftChapter, type DraftLesson, type OnStep } from "../types";
import { affinity, chapterConcepts, conceptActivity, type OChapter, type OConcept } from "./concepts";
import { buildOutline } from "./outline";
import { parseExercises } from "./practice";
import { buildQuiz } from "./quiz";
import { fits, similar, words } from "./text";

/*
 * OFFLINE ANALYZER (no network): structure-aware and verbatim.
 * Chapters and concepts come from the PDF's own headings and definitions; every sentence a learner
 * sees is copied from the PDF with its page; worked examples and exercises are the PDF's own.
 */

export async function analyzeOffline(input: AnalysisInput, onStep: OnStep): Promise<AnalysisResult> {
  const doc = input.document ?? documentFromPages(input.pages);

  await onStep("identifying_chapters");
  const outline = buildOutline(doc, input.title);
  const coverage: CoverageNote[] = outline.skipped.map((s) => ({ title: s.title, pages: s.pages, reason: s.reason }));

  await onStep("analyzing_concepts");
  let chapters: OChapter[] = [];
  for (const ch of outline.chapters) {
    const built = chapterConcepts(ch);
    if (built) chapters.push(built);
    else coverage.push({ title: ch.title, pages: [], reason: "no_concept" });
  }
  // Limits: extra chapters/concepts are reported, never silently dropped.
  for (const ch of chapters.slice(MAX_CHAPTERS)) coverage.push({ title: ch.title, pages: [ch.pages.from], reason: "not_analyzed" });
  chapters = chapters.slice(0, MAX_CHAPTERS);
  for (const ch of chapters) {
    for (const c of ch.concepts.slice(MAX_CONCEPTS_PER_CHAPTER)) coverage.push({ title: c.title, pages: [c.pages.from], reason: "not_analyzed" });
    ch.concepts = ch.concepts.slice(0, MAX_CONCEPTS_PER_CHAPTER);
  }
  if (chapters.length === 0) throw new Error("offline analyzer: no concepts found");

  // Exercises go to the concept they are about.
  const all = chapters.flatMap((ch) => ch.concepts);
  for (const practice of outline.practice) {
    for (const ex of parseExercises(practice)) {
      if (!ex.answer) coverage.push({ title: `${practice.title} ${ex.n}`, pages: [ex.pages.from], reason: "exercise_no_answer" });
      const best = all.reduce((b, c) => (affinity(ex.statement, c, all) > affinity(ex.statement, b, all) ? c : b), all[0]);
      // Linked to the closest concept of the course; with no word in common at all, it's reported.
      if (affinity(ex.statement, best, all) > 0) best.exercises.push(ex);
      else coverage.push({ title: `${practice.title} ${ex.n}`, pages: [ex.pages.from], reason: "exercise_unlinked" });
    }
  }

  await onStep("generating_activities");
  const drafts: DraftChapter[] = chapters.map((ch) => ({
    title: ch.title,
    pages: ch.pages,
    concepts: ch.concepts.map((c) => ({ title: c.title, summary: c.summary.text, type: c.type, pages: conceptPages(c) })),
  }));
  const lessons: DraftLesson[][] = chapters.map((ch) => ch.concepts.map((c) => lessonFor(c, ch, all, input)));
  return { engine: "local", chapters: drafts, lessons, coverage };
}

const conceptPages = (c: OConcept) => ({
  from: Math.min(c.pages.from, ...c.examples.map((e) => e.pages.from)),
  to: Math.max(c.pages.to, ...c.examples.map((e) => e.pages.to)),
});

function lessonFor(c: OConcept, ch: OChapter, all: OConcept[], input: AnalysisInput): DraftLesson {
  const neighbours = ch.concepts.filter((o) => o !== c);
  // Key points: other sentences of THIS concept (or its list), whole and short, never repeating the big idea.
  const candidates = [...c.passage.map((s) => s.text).filter((s) => s !== c.summary.text), ...(c.steps ? [] : c.listItems)];
  const keyPoints: string[] = [];
  for (const k of candidates) {
    if (!fits(k, 28) || words(k).length < 4 || similar(k, c.summary.text) || keyPoints.some((p) => similar(p, k))) continue;
    if (c.examples.some((e) => e.text.includes(k))) continue;
    keyPoints.push(k);
    if (keyPoints.length === 3) break;
  }
  const excerpt = [c.summary.text, ...c.passage.map((s) => s.text).filter((s) => s !== c.summary.text)].join(" ").slice(0, 900);
  return {
    activityKind: suggestedActivity(c.type, undefined),
    bigIdea: c.summary.text,
    activity: conceptActivity(c, neighbours) ?? { kind: "cards", cards: [{ term: c.title, meaning: c.summary.text }] },
    keyPoints,
    // Offline, the full explanation IS the PDF passage: shown as "See it in your PDF".
    explanation: "",
    quiz: buildQuiz(c, ch.concepts, all, input.language),
    source: { pages: conceptPages(c), quote: excerpt },
  };
}

/** Old callers without a structured document: one paragraph per line, every page "content". */
function documentFromPages(pages: string[]): PdfDocument {
  return {
    direction: "ltr",
    pages: pages.map((text, i) => ({
      page: i + 1,
      label: null,
      status: text.trim() ? "text" : "empty",
      role: "content",
      figures: 0,
      text,
      blocks: text
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => ({ kind: "paragraph" as const, page: i + 1, text: l.trim() })),
    })),
  };
}
