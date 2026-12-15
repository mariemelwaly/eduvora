"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { submitAnswer, type AnswerResult } from "@/features/learning/actions";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/lib/cn";
import type { MasteryStatus, PublicLesson } from "@/types/domain";

type Graded = Extract<AnswerResult, { ok: true }>;

export type QuizSummary = { correct: number; total: number; mastery: { percent: number; status: MasteryStatus } | null };

/**
 * One question at a time: choose → "Check answer" (graded on the server) → feedback with the
 * PDF-grounded explanation → next. The end screen shows the score and the concept's new mastery.
 */
export function LessonQuiz({
  courseId,
  conceptId,
  questions,
  nextHref,
  courseHref,
  onDone,
}: {
  courseId: string;
  conceptId: string;
  questions: PublicLesson["quiz"];
  nextHref: string | null;
  courseHref: string;
  /** Inside the lesson flow: the end screen offers "Continue" (to the recap) instead of navigation. */
  onDone?: (summary: QuizSummary) => void;
}) {
  const t = useTranslations("lesson");
  const space = useTranslations("space");
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [graded, setGraded] = useState<Graded | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [error, setError] = useState<"error" | "sessionEnded" | null>(null);
  const [lastMastery, setLastMastery] = useState<{ percent: number; status: MasteryStatus } | null>(null);
  const [pending, startTransition] = useTransition();
  const feedbackRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const legendId = useId();

  const done = results.length === questions.length && graded === null;
  const question = questions[index];

  // Move focus to the new question (keyboard and screen-reader users), but not on first render.
  useEffect(() => {
    if (moved.current) questionRef.current?.focus();
    moved.current = true;
  }, [index, done]);

  const check = () => {
    if (choice === null || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await submitAnswer({ courseId, conceptId, questionId: question.id, choiceIndex: choice });
      if (!result.ok) {
        setError(result.error === "no_session" ? "sessionEnded" : "error");
        return;
      }
      setGraded(result);
      requestAnimationFrame(() => feedbackRef.current?.focus());
    });
  };

  const advance = () => {
    if (!graded) return;
    setResults((r) => [...r, graded.correct]);
    setLastMastery({ percent: graded.masteryPercent, status: graded.status });
    setGraded(null);
    setChoice(null);
    if (index + 1 < questions.length) setIndex(index + 1);
  };

  const restart = () => {
    setIndex(0);
    setResults([]);
    setGraded(null);
    setChoice(null);
  };

  if (done) {
    const correct = results.filter(Boolean).length;
    const tone = { not_started: "forest", in_progress: "butter", mastered: "sage", needs_review: "coral" } as const;
    return (
      <div className="grid gap-5">
        <h3 ref={questionRef} tabIndex={-1} className="font-display text-xl font-bold outline-none">
          {t("scoreTitle")}
        </h3>
        <p className="text-lg font-semibold" role="status">
          {t("score", { correct: String(correct), total: String(questions.length) })}
        </p>
        {lastMastery && (
          <div className="grid max-w-md gap-2">
            <p className="flex items-center justify-between text-sm">
              <span className="text-ink-muted">{t("masteryLabel")}</span>
              <span className="font-semibold">
                {space(`mastery.${lastMastery.status}`)} · {space("percent", { value: String(lastMastery.percent) })}
              </span>
            </p>
            <ProgressBar value={lastMastery.percent} label={t("masteryLabel")} tone={tone[lastMastery.status]} />
          </div>
        )}
        <div className="flex flex-wrap gap-3 pt-2">
          {onDone ? (
            <button
              type="button"
              onClick={() => onDone({ correct, total: questions.length, mastery: lastMastery })}
              className={buttonClasses({})}
            >
              <span>{t("flow.quizDone")}</span>
              <ArrowIcon />
            </button>
          ) : nextHref ? (
            <Link href={nextHref} className={buttonClasses({})}>
              <span>{t("next")}</span>
              <ArrowIcon />
            </Link>
          ) : (
            <Link href={courseHref} className={buttonClasses({})}>
              {t("finish")}
            </Link>
          )}
          <button type="button" onClick={restart} className={buttonClasses({ variant: "outline" })}>
            {t("retake")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (graded) advance();
        else check();
      }}
    >
      <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
        {t("question", { index: String(index + 1), total: String(questions.length) })}
      </p>
      <fieldset className="grid gap-3" aria-labelledby={legendId} disabled={graded !== null || pending}>
        <h3 id={legendId} ref={questionRef} tabIndex={-1} dir="auto" className="font-semibold whitespace-pre-line outline-none">
          {question.prompt}
        </h3>
        {question.choices.map((text, i) => {
          const isRight = graded !== null && graded.answerIndex === i;
          const isWrongPick = graded !== null && !graded.correct && choice === i;
          return (
            <label
              key={i}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-forest",
                isRight
                  ? "border-sage bg-sage-wash"
                  : isWrongPick
                    ? "border-coral bg-coral-wash"
                    : choice === i
                      ? "border-forest bg-butter-wash"
                      : "border-line bg-paper hover:border-forest/40",
              )}
            >
              <input
                type="radio"
                name={`q-${question.id}`}
                checked={choice === i}
                onChange={() => setChoice(i)}
                className="mt-1 accent-forest"
              />
              <span dir="auto" className="flex-1">
                {text}
              </span>
            </label>
          );
        })}
      </fieldset>

      {graded && (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          role="status"
          className={cn(
            "grid gap-1 rounded-md border p-4 text-sm outline-none",
            graded.correct ? "border-sage/60 bg-sage-wash" : "border-coral/70 bg-coral-wash",
          )}
        >
          <p className="font-semibold">{graded.correct ? t("correct") : t("incorrect")}</p>
          {!graded.correct && <p>{t("rightAnswer", { answer: question.choices[graded.answerIndex] })}</p>}
          {graded.explanation && (
            <p dir="auto" className="text-forest/80">
              {graded.explanation}
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-coral-deep">
          {t(error)}
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={!graded && (choice === null || pending)}
          aria-busy={pending || undefined}
          className={buttonClasses({})}
        >
          {graded ? (index + 1 < questions.length ? t("nextQuestion") : t("scoreTitle")) : pending ? t("checking") : t("check")}
        </button>
      </div>
    </form>
  );
}
