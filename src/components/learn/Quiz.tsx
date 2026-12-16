"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { passMark, saveQuizResult, useCourseResults } from "@/features/learn/localProgress";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { QuizQuestion } from "@/types/domain";

/**
 * Multiple-choice quiz for one concept: one question at a time, instant feedback with the
 * explanation, then a score. Passing (2 of 3) completes the concept — saved in this browser.
 */
export function Quiz({ courseId, conceptId, questions }: { courseId: string; conceptId: string; questions: QuizQuestion[] }) {
  const t = useTranslations("learn.quiz");
  const results = useCourseResults(courseId);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const groupId = useId();

  const question = questions[index];
  const chosen = answers[index];
  const answered = chosen !== undefined;
  const score = answers.filter((a, i) => a === questions[i]?.correctIndex).length;
  const needed = passMark(questions.length);

  // Move focus to the new question / the result, so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (!moved.current) return;
    (finished ? resultRef.current : headingRef.current)?.focus();
  }, [index, finished]);

  const choose = (option: number) => {
    if (answered) return;
    const next = [...answers];
    next[index] = option;
    setAnswers(next);
  };

  const advance = () => {
    moved.current = true;
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      return;
    }
    saveQuizResult(courseId, conceptId, score, questions.length);
    setFinished(true);
  };

  const restart = () => {
    moved.current = true;
    setAnswers([]);
    setIndex(0);
    setFinished(false);
  };

  if (finished) {
    const passed = score >= needed;
    return (
      <div
        ref={resultRef}
        tabIndex={-1}
        role="status"
        className={cn("grid gap-4 rounded-lg border p-6 outline-none", passed ? "border-butter bg-butter-wash" : "border-coral/70 bg-coral-wash")}
      >
        <p className="font-display text-2xl font-bold">{t("score", { score: String(score), total: String(questions.length) })}</p>
        <p>{passed ? t("passed") : t("notPassed", { needed: String(needed) })}</p>
        <p className="text-xs text-ink-muted">{t("savedLocally")}</p>
        <button type="button" onClick={restart} className={buttonClasses({ variant: "outline", className: "w-fit bg-paper" })}>
          {t("retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-3">
        <h3 ref={headingRef} tabIndex={-1} id={groupId} className="text-sm font-semibold tracking-[0.14em] text-ink-muted uppercase outline-none">
          {t("question", { index: String(index + 1), total: String(questions.length) })}
        </h3>
        {results[conceptId]?.passed && <span className="rounded-full bg-butter px-2.5 py-0.5 text-xs font-semibold">✓</span>}
      </div>
      <p className="font-display text-xl font-bold">{question.question}</p>

      <ul role="list" aria-labelledby={groupId} className="grid gap-3">
        {question.options.map((option, i) => {
          const isCorrect = i === question.correctIndex;
          const isChosen = i === chosen;
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => choose(i)}
                disabled={answered}
                aria-pressed={isChosen}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md border-2 px-4 py-3 text-start transition-colors",
                  !answered && "border-line bg-paper hover:border-forest",
                  answered && isCorrect && "border-forest bg-sage-wash",
                  answered && isChosen && !isCorrect && "border-coral bg-coral-wash",
                  answered && !isCorrect && !isChosen && "border-line bg-paper opacity-70",
                )}
              >
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-current/30 text-sm font-bold">
                  {answered && isCorrect ? "✓" : answered && isChosen ? "✗" : String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1">{option}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite">
        {answered && (
          <div className={cn("grid gap-1.5 rounded-md p-4", chosen === question.correctIndex ? "bg-sage-wash" : "bg-coral-wash")}>
            <p className="font-semibold">{chosen === question.correctIndex ? t("correct") : t("incorrect")}</p>
            {chosen !== question.correctIndex && (
              <p className="text-sm">{t("answerWas", { answer: question.options[question.correctIndex] ?? "" })}</p>
            )}
            {question.explanation && <p className="text-sm text-ink-muted">{question.explanation}</p>}
          </div>
        )}
      </div>

      {answered && (
        <button type="button" onClick={advance} className={buttonClasses({ className: "w-fit" })}>
          {index + 1 < questions.length ? t("next") : t("seeResult")}
        </button>
      )}
    </div>
  );
}
