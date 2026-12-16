import "server-only";
import { analyzeWithGemini, isGeminiConfigured } from "@/lib/ai/geminiAnalyzer";
import { analyzeOffline } from "@/lib/ai/offline";
import { findSourcePassage } from "@/lib/ai/textActivities";
import type { AnalysisInput, AnalysisResult, CoverageNote, OnStep } from "@/lib/ai/types";
import type { OConcept } from "@/lib/ai/offline/concepts";
import { buildQuiz } from "@/lib/ai/offline/quiz";
import { findQuote, indexDocument, rangeScope } from "@/lib/grounding/support";
import { checkQuestion, groundResult, type Grounded } from "@/lib/grounding/validate";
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
  // pdf.js may take over (detach) the buffer it reads: keep the original for the AI.
  const document = await extractPdfDocument(bytes.slice());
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
      result = await analyzeWithGemini(input, onStep, bytes);
    } catch (e) {
      if (opts.fallback === false) throw e;
      console.error("[eduvora] Gemini analysis failed, using the offline analyzer:", e);
      result = await analyzeOffline(input, onStep);
    }
  }

  // Every result, whatever engine produced it, goes through the grounding check.
  let grounded = groundResult(result, analyzed, opts.language);
  if (grounded.result.chapters.length === 0) {
    // Nothing verifiable at all: never a course with invented content, never an empty "ready" course.
    if (result.engine !== "gemini" || opts.fallback === false) throw new Error("No content of the analysis could be verified against the PDF");
    console.error("[eduvora] no AI content could be verified, using the offline analyzer");
    result = await analyzeOffline(input, onStep);
    grounded = groundResult(result, analyzed, opts.language);
  }
  if (result.engine === "gemini") addFallbackQuestions(grounded, analyzed, opts.language);
  if (grounded.rejections.length) console.info(`[eduvora] grounding removed ${grounded.rejections.length} item(s):`, grounded.rejections.slice(0, 20));
  const { chapters, lessons } = toCourseContent(grounded, input.pages);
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
      grounding: grounded.summary,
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
function toCourseContent({ result, verification, removed }: Grounded, pages: string[]): { chapters: Chapter[]; lessons: Record<ID, Lesson> } {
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
          activity: lesson.activity ?? undefined,
          keyPoints: lesson.keyPoints,
          explanation: lesson.explanation,
          // Verbatim from the extracted PDF text (never model-written), for "See it in your PDF".
          source: lesson.source ? { pages: lesson.source.pages, excerpt: lesson.source.quote } : findSourcePassage(pages, concept.title, concept.pages),
          quiz: lesson.quiz.map((q, i) => ({ id: `q${i + 1}`, ...q })),
          verification: { status: verification[c][k], removed: removed[c][k] },
        };
        return {
          id,
          chapterId,
          title: concept.title,
          summary: concept.summary,
          type: concept.type,
          sourcePages: concept.pages,
          verification: verification[c][k],
          ...(lesson.quiz.length === 0 && { hasQuiz: false }),
        };
      }),
    };
  });
  return { chapters, lessons };
}

/**
 * AI concepts left without any verifiable question: questions built from their VERIFIED content
 * (summary + verified quote) by the offline quiz builder, then checked like any other question.
 */
function addFallbackQuestions(g: Grounded, doc: PdfDocument, language: LearningLanguage) {
  const index = indexDocument(doc);
  const adapters = g.result.chapters.map((ch, c) =>
    ch.concepts.map((concept, k): OConcept => {
      const lesson = g.result.lessons[c][k];
      const quote = [...(lesson.evidence ?? []), lesson.source].find((e) => e && findQuote(e.quote, index).length);
      return {
        title: concept.title,
        summary: { text: concept.summary, page: concept.pages.from },
        quote: quote ? { text: quote.quote, page: quote.pages.from } : undefined,
        type: concept.type,
        pages: concept.pages,
        passage: [{ text: concept.summary, page: concept.pages.from }],
        definitions: [],
        steps: null,
        listItems: [],
        formulas: [],
        causes: [],
        tables: [],
        examples: [],
        exercises: [],
      };
    }),
  );
  const all = adapters.flat();
  g.result.chapters.forEach((ch, c) =>
    ch.concepts.forEach((concept, k) => {
      const lesson = g.result.lessons[c][k];
      if (lesson.quiz.length > 0 || g.verification[c][k] === "unverified" || !adapters[c][k].quote) return;
      const ctx = { title: concept.title, conceptScope: rangeScope(index, concept.pages.from, concept.pages.to), index, language };
      for (const q of buildQuiz(adapters[c][k], adapters[c], all, language)) {
        const v = checkQuestion(q, ctx);
        if (v.ok) lesson.quiz.push(v.question);
      }
      g.summary.questions.verified += lesson.quiz.length;
    }),
  );
}
