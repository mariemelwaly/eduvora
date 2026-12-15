"use server";

import { getSession } from "@/features/session/session";
import { getStoredCourse, updateLearningState } from "@/lib/store/workspaceStore";
import type { ActivityEvent, Attempt, ConceptProgress, MasteryStatus } from "@/types/domain";
import { computeMastery } from "./mastery";

export type AnswerResult =
  | {
      ok: true;
      correct: boolean;
      answerIndex: number;
      explanation: string;
      masteryPercent: number;
      status: MasteryStatus;
    }
  | { ok: false; error: "no_session" | "not_found" | "invalid" };

/**
 * Grades one quiz answer ON THE SERVER (the browser never has the answer key), records the attempt
 * and updates mastery for the concept.
 */
export async function submitAnswer(input: {
  courseId: string;
  conceptId: string;
  questionId: string;
  choiceIndex: number;
}): Promise<AnswerResult> {
  const session = await getSession();
  if (session.kind !== "demo" || !session.workspaceId) return { ok: false, error: "no_session" };
  const { courseId, conceptId, questionId, choiceIndex } = input;
  if (![courseId, conceptId, questionId].every((v) => typeof v === "string" && v.length < 100) || !Number.isInteger(choiceIndex)) {
    return { ok: false, error: "invalid" };
  }

  const stored = await getStoredCourse(session.workspaceId, courseId);
  const lesson = stored?.course.status === "ready" ? stored.lessons[conceptId] : undefined;
  const question = lesson?.quiz.find((q) => q.id === questionId);
  if (!lesson || !question) return { ok: false, error: "not_found" };
  if (choiceIndex < 0 || choiceIndex >= question.choices.length) return { ok: false, error: "invalid" };

  const correct = choiceIndex === question.answerIndex;
  const now = new Date().toISOString();
  const key = `${courseId}/${conceptId}`;

  const mastery = await updateLearningState(session.workspaceId, (state) => {
    const latest = { ...(state.answers[key] ?? {}), [questionId]: correct };
    const result = computeMastery(latest, lesson.quiz.length);
    const before = state.progress.find((p) => p.courseId === courseId && p.conceptId === conceptId);

    const progress: ConceptProgress = {
      courseId,
      conceptId,
      status: result.status,
      masteryPercent: result.masteryPercent,
      attemptCount: (before?.attemptCount ?? 0) + 1,
      lastAttemptAt: now,
    };
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      courseId,
      conceptId,
      activityKind: lesson.activityKind,
      correct,
      attemptedAt: now,
    };
    const events: ActivityEvent[] = [];
    if (!before) events.push({ id: crypto.randomUUID(), type: "concept_started", courseId, conceptId, occurredAt: now });
    if (result.status === "mastered" && before?.status !== "mastered") {
      events.push({ id: crypto.randomUUID(), type: "concept_mastered", courseId, conceptId, occurredAt: now });
    }

    return {
      state: {
        answers: { ...state.answers, [key]: latest },
        progress: [...state.progress.filter((p) => p !== before), progress],
        attempts: [attempt, ...state.attempts].slice(0, 500),
        activity: [...events, ...state.activity].slice(0, 200),
      },
      result,
    };
  });

  return {
    ok: true,
    correct,
    answerIndex: question.answerIndex,
    explanation: question.explanation,
    masteryPercent: mastery.masteryPercent,
    status: mastery.status,
  };
}
