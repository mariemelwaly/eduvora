import "server-only";
import type { AnalysisInput, OnStep } from "@/lib/ai/types";
import { PdfReadError } from "@/lib/pdf/extract";
import { analyzePdf, type AnalyzedCourse } from "./analyzePdf";
import {
  failCourse,
  readUploadedPdf,
  setProcessingStep,
  updateCourse,
  updateLearningState,
} from "@/lib/store/workspaceStore";
import { processingSteps, type ID, type ProcessingStep } from "@/types/domain";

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
    let bytes: Uint8Array;
    try {
      bytes = await readUploadedPdf(workspaceId, courseId);
    } catch {
      await failCourse(workspaceId, courseId, "extracting", "unreadable_pdf");
      return;
    }
    let analyzed: AnalyzedCourse;
    try {
      analyzed = await analyzePdf(bytes, {
        title,
        language,
        onStep,
        onExtracted: (pageCount) => updateCourse(workspaceId, courseId, (s) => ({ ...s, course: { ...s.course, pageCount } })),
      });
    } catch (e) {
      if (!(e instanceof PdfReadError)) throw e;
      await failCourse(workspaceId, courseId, "extracting", e.code);
      return;
    }

    const { chapters, lessons, analysis, pageCount } = analyzed;
    await updateCourse(workspaceId, courseId, (s) => {
      return {
        lessons,
        updatedAt: s.updatedAt,
        course: {
          ...s.course,
          processing: undefined,
          status: "ready",
          pageCount,
          chapters,
          chapterCount: chapters.length,
          conceptCount: chapters.reduce((n, ch) => n + ch.concepts.length, 0),
          analysis,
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
