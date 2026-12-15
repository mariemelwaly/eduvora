import "server-only";
import { analyzeWithGemini, isGeminiConfigured } from "@/lib/ai/geminiAnalyzer";
import { analyzeLocally } from "@/lib/ai/localAnalyzer";
import { findSourcePassage } from "@/lib/ai/textActivities";
import type { AnalysisInput, AnalysisResult, OnStep } from "@/lib/ai/types";
import { PdfReadError, extractPdfPages } from "@/lib/pdf/extract";
import {
  failCourse,
  readUploadedPdf,
  setProcessingStep,
  updateCourse,
  updateLearningState,
} from "@/lib/store/workspaceStore";
import { processingSteps, type Chapter, type ID, type Lesson, type ProcessingStep } from "@/types/domain";

/** Analysis limits: very long PDFs are analyzed up to here, and the course says so. */
const MAX_ANALYZED_PAGES = 120;
const MAX_ANALYZED_CHARS = 400_000;

/**
 * Runs the whole pipeline for one uploaded course. Called in the background (`after()`), so it
 * never throws: every failure ends as a "failed" course with a contract error code.
 */
export async function processCourse(workspaceId: string, courseId: ID, title: string, language: AnalysisInput["language"]) {
  let current: ProcessingStep = "extracting";
  // Steps only move forward, even when the offline analyzer takes over after the AI fails.
  const onStep: OnStep = async (step) => {
    if (processingSteps.indexOf(step) <= processingSteps.indexOf(current)) return;
    current = step;
    await setProcessingStep(workspaceId, courseId, step);
  };

  try {
    await setProcessingStep(workspaceId, courseId, "extracting");
    let pages: string[];
    try {
      pages = await extractPdfPages(await readUploadedPdf(workspaceId, courseId));
    } catch (e) {
      await failCourse(workspaceId, courseId, "extracting", e instanceof PdfReadError ? e.code : "unreadable_pdf");
      return;
    }

    const analyzed = limitPages(pages);
    await updateCourse(workspaceId, courseId, (s) => ({ ...s, course: { ...s.course, pageCount: pages.length } }));
    const input: AnalysisInput = { title, language, pages: analyzed };

    let result: AnalysisResult;
    try {
      result = isGeminiConfigured() ? await analyzeWithGemini(input, onStep) : await analyzeLocally(input, onStep);
    } catch (e) {
      if (!isGeminiConfigured()) throw e;
      console.error(`[eduvora] Gemini analysis failed for ${courseId}, using the offline analyzer:`, e);
      result = await analyzeLocally(input, onStep);
    }

    const { chapters, lessons } = toCourseContent(result, analyzed);
    await updateCourse(workspaceId, courseId, (s) => {
      return {
        lessons,
        updatedAt: s.updatedAt,
        course: {
          ...s.course,
          processing: undefined,
          status: "ready",
          chapters,
          chapterCount: chapters.length,
          conceptCount: chapters.reduce((n, ch) => n + ch.concepts.length, 0),
          analysis: { engine: result.engine, pagesAnalyzed: analyzed.length },
        },
      };
    });
    await updateLearningState(workspaceId, (state) => ({
      state: {
        ...state,
        activity: [
          { id: crypto.randomUUID(), type: "course_ready" as const, courseId, occurredAt: new Date().toISOString() },
          ...state.activity,
        ],
      },
      result: null,
    }));
  } catch (e) {
    console.error(`[eduvora] Analysis failed for ${courseId}:`, e);
    await failCourse(workspaceId, courseId, current, "analysis_failed").catch(() => undefined);
  }
}

function limitPages(pages: string[]) {
  const kept: string[] = [];
  let chars = 0;
  for (const page of pages.slice(0, MAX_ANALYZED_PAGES)) {
    if (kept.length > 0 && chars + page.length > MAX_ANALYZED_CHARS) break;
    kept.push(page);
    chars += page.length;
  }
  return kept;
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
          source: findSourcePassage(pages, concept.title, concept.pages),
          quiz: lesson.quiz.map((q, i) => ({ id: `q${i + 1}`, ...q })),
        };
        return { id, chapterId, title: concept.title, summary: concept.summary, type: concept.type, sourcePages: concept.pages };
      }),
    };
  });
  return { chapters, lessons };
}
