"use client";

import { useSyncExternalStore } from "react";

/**
 * Quiz results, kept in this browser only (localStorage) until the backend tracks progress.
 * Key per course: "eduvora:quiz:<courseId>" → { [conceptId]: QuizResult }.
 */
export type QuizResult = { score: number; total: number; passed: boolean; at: string };
export type CourseResults = Record<string, QuizResult>;

/** A concept is completed with at least 2 of 3 correct answers (two thirds, rounded up). */
export function passMark(total: number) {
  return Math.ceil((total * 2) / 3);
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

export function saveQuizResult(courseId: string, conceptId: string, score: number, total: number) {
  const current = read(courseId);
  const previous = current[conceptId];
  const passed = score >= passMark(total);
  // Never lose a completion: keep the best result.
  if (previous && previous.passed && !passed) return;
  const next = { ...current, [conceptId]: { score, total, passed, at: new Date().toISOString() } };
  try {
    window.localStorage.setItem(keyFor(courseId), JSON.stringify(next));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(EVENT));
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
