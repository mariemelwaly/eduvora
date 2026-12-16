"use client";

import { useSyncExternalStore } from "react";
import type { ConceptProgress, ID, MasteryStatus } from "@/types/domain";

/**
 * Quiz results, kept in this browser only (localStorage) until the backend tracks progress.
 * Key per course: "eduvora:quiz:<courseId>" → { [conceptId]: QuizResult }.
 * We keep the LATEST result of each concept (older entries may also have `passed`: ignored).
 */
export type QuizResult = { score: number; total: number; at: string; attempts?: number };
export type CourseResults = Record<string, QuizResult>;

/**
 * Mastery rules (same as the team's adaptive engine v0, features/learning/mastery):
 *  - mastered:      ≥ 80 % correct
 *  - needs_review:  < 50 % correct
 *  - in_progress:   anything in between
 */
export const MASTERED_AT = 80;
export const REVIEW_BELOW = 50;

export function masteryOf(result: QuizResult | undefined): { status: MasteryStatus; percent: number } {
  if (!result || result.total === 0) return { status: "not_started", percent: 0 };
  const percent = Math.round((result.score / result.total) * 100);
  const status: MasteryStatus = percent >= MASTERED_AT ? "mastered" : percent < REVIEW_BELOW ? "needs_review" : "in_progress";
  return { status, percent };
}

/** The results as ConceptProgress, for code shared with the server-side progress model. */
export function progressMap(courseId: ID, results: CourseResults): Map<ID, ConceptProgress> {
  const map = new Map<ID, ConceptProgress>();
  for (const [conceptId, result] of Object.entries(results)) {
    const { status, percent } = masteryOf(result);
    map.set(conceptId, {
      courseId,
      conceptId,
      status,
      masteryPercent: percent,
      attemptCount: result.attempts ?? 1,
      lastAttemptAt: result.at,
    });
  }
  return map;
}

const keyFor = (courseId: string) => `eduvora:quiz:${courseId}`;
const EVENT = "eduvora:quiz-change";
const EMPTY: CourseResults = {};

// useSyncExternalStore needs the same object back while nothing changed: cache by raw string.
const cache = new Map<string, { raw: string | null; value: CourseResults }>();

function read(courseId: string): CourseResults {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(keyFor(courseId));
  } catch {
    return EMPTY; // storage disabled (private mode, policy): nothing remembered
  }
  const hit = cache.get(courseId);
  if (hit && hit.raw === raw) return hit.value;
  let value: CourseResults = EMPTY;
  try {
    value = raw ? (JSON.parse(raw) as CourseResults) : EMPTY;
  } catch {
    value = EMPTY;
  }
  cache.set(courseId, { raw, value });
  return value;
}

/** Saves the result of a finished quiz and returns the concept's new mastery. */
export function saveQuizResult(courseId: string, conceptId: string, score: number, total: number) {
  const current = read(courseId);
  const result: QuizResult = { score, total, at: new Date().toISOString(), attempts: (current[conceptId]?.attempts ?? 0) + 1 };
  try {
    window.localStorage.setItem(keyFor(courseId), JSON.stringify({ ...current, [conceptId]: result }));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // storage disabled: the result is shown but not remembered
  }
  return masteryOf(result);
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Results for one course. Empty on the server and on first paint (no hydration mismatch). */
export function useCourseResults(courseId: string): CourseResults {
  return useSyncExternalStore(
    subscribe,
    () => read(courseId),
    () => EMPTY,
  );
}

/* --------------------------------------------------- several courses at once (My Progress) */

const EMPTY_ALL: Record<string, CourseResults> = {};
let allCache: { key: string; value: Record<string, CourseResults> } = { key: "", value: EMPTY_ALL };

function readAll(courseIds: string[]): Record<string, CourseResults> {
  const key = courseIds.join("|");
  const next: Record<string, CourseResults> = {};
  for (const id of courseIds) next[id] = read(id);
  // Same object back while nothing changed (read() already caches each course).
  const prev = allCache.value;
  if (allCache.key === key && courseIds.every((id) => prev[id] === next[id])) return prev;
  allCache = { key, value: next };
  return next;
}

/** Results of several courses, keyed by course id. Empty on the server and on first paint. */
export function useAllCourseResults(courseIds: string[]): Record<string, CourseResults> {
  return useSyncExternalStore(
    subscribe,
    () => readAll(courseIds),
    () => EMPTY_ALL,
  );
}
