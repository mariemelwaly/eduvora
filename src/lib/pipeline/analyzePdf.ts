import "server-only";
import { analyzeWithGemini, isGeminiConfigured } from "@/lib/ai/geminiAnalyzer";
import { analyzeOffline } from "@/lib/ai/offline";
import { findSourcePassage } from "@/lib/ai/textActivities";
import type { AnalysisInput, AnalysisResult, CoverageNote, OnStep } from "@/lib/ai/types";
import { assertReadable, extractPdfDocument } from "@/lib/pdf/extract";
import type { PdfDocument } from "@/lib/pdf/types";
import type { Chapter, CourseAnalysisInfo, ID, LearningLanguage, Lesson } from "@/types/domain";

/** Analysis limits: very long PDFs are analyzed up to here, and the course says so. */
const MAX_ANALYZED_PAGES = 120;
const MAX_ANALYZED_CHARS = 400_000;

export type AnalyzeOptions = {
  title: string;
  language: LearningLanguage;
  /** auto: Gemini when configured, else offline. */
  engine?: "auto" | "local" | "gemini";
  /** When Gemini fails, use the offline analyzer instead of failing (default: true). */
  fallback?: boolean;
  onStep?: OnStep;
  /** Called once the PDF has been read, before the (slower) analysis. */
  onExtracted?: (pageCount: number) => Promise<void>;
};

export type AnalyzedCourse = {
  document: PdfDocument;
  pageCount: number;
  chapters: Chapter[];
  lessons: Record<ID, Lesson>;
  analysis: CourseAnalysisInfo;
};

/**
 * The whole PDF → course pipeline, shared by the app (processCourse) and the evaluation
 * (scripts/eval-pdf.mjs): extraction → analysis (Gemini or offline) → course content.
 * Throws PdfReadError for unreadable or fully scanned PDFs; other errors when analysis fails.
 */
export async function analyzePdf(bytes: Uint8Array, opts: AnalyzeOptions): Promise<AnalyzedCourse> {
  const onStep = opts.onStep ?? (async () => {});
  const document = await extractPdfDocument(bytes);
  assertReadable(document);
  await opts.onExtracted?.(document.pages.length);

  const { analyzed, coverage } = limitPages(document);
  const input: AnalysisInput = { title: opts.title, language: opts.language, pages: analyzed.pages.map((p) => p.text), document: analyzed };

  const engine = opts.engine ?? "auto";
  const useGemini = engine === "gemini" || (engine === "auto" && isGeminiConfigured());
  let result: AnalysisResult;
  if (!useGemini) result = await analyzeOffline(input, onStep);
  else {
    try {
      result = await analyzeWithGemini(input, onStep);
    } catch (e) {
      if (opts.fallback === false) throw e;
      console.error("[eduvora] Gemini analysis failed, using the offline analyzer:", e);
      result = await analyzeOffline(input, onStep);
    }
  }

  const { chapters, lessons } = toCourseContent(result, input.pages);
  const pageLabels = Object.fromEntries(document.pages.filter((p) => p.label).map((p) => [String(p.page), p.label!]));
  return {
    document,
    pageCount: document.pages.length,
    chapters,
    lessons,
    analysis: {
      engine: result.engine,
      pagesAnalyzed: analyzed.pages.length,
      pageLabels,
      coverage: [...(result.coverage ?? []), ...coverage],
    },
  };
}

function limitPages(doc: PdfDocument): { analyzed: PdfDocument; coverage: CoverageNote[] } {
  const kept: PdfDocument["pages"] = [];
  let chars = 0;
  for (const page of doc.pages.slice(0, MAX_ANALYZED_PAGES)) {
    if (kept.length > 0 && chars + page.text.length > MAX_ANALYZED_CHARS) break;
    kept.push(page);
    chars += page.text.length;
  }
  const rest = doc.pages.slice(kept.length).map((p) => p.page);
  return { analyzed: { ...doc, pages: kept }, coverage: rest.length ? [{ title: "", pages: rest, reason: "not_analyzed" }] : [] };
}

/** Gives the analyzer's drafts stable ids: ch1…, k1…, q1…. */
function toCourseContent(result: AnalysisResult, pages: string[]): { chapters: Chapter[]; lessons: Record<ID, Lesson> } {
  const lessons: Record<ID, Lesson> = {};
  let conceptNo = 0;
  const chapters: Chapter[] = result.chapters.map((draft, c) => {
    const chapterId = `ch${c + 1}`;
    return {
      id: chapterId,
      index: c + 1,
      title: draft.title,
      pages: draft.pages,
      concepts: draft.concepts.map((concept, k) => {
        const id = `k${++conceptNo}`;
        const lesson = result.lessons[c][k];
        lessons[id] = {
          conceptId: id,
          activityKind: lesson.activityKind,
          version: 2,
          bigIdea: lesson.bigIdea,
          activity: lesson.activity,
          keyPoints: lesson.keyPoints,
          explanation: lesson.explanation,
          // Verbatim from the extracted PDF text (never model-written), for "See it in your PDF".
          source: lesson.source ? { pages: lesson.source.pages, excerpt: lesson.source.quote } : findSourcePassage(pages, concept.title, concept.pages),
          quiz: lesson.quiz.map((q, i) => ({ id: `q${i + 1}`, ...q })),
        };
        return { id, chapterId, title: concept.title, summary: concept.summary, type: concept.type, sourcePages: concept.pages };
      }),
    };
  });
  return { chapters, lessons };
}
