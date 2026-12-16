"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { buttonClasses } from "@/components/ui/Button";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/lib/cn";
import type { ActivityKind, LessonActivityKind, LessonContent, QuizQuestion } from "@/types/domain";
import { Activity } from "./activities";
import { LessonQuiz, type QuizSummary } from "./LessonQuiz";

type Step = "idea" | "explore" | "check" | "recap";

/** The label shown above each activity (same names as the adaptive engine's activity formats). */
const activityLabel: Record<LessonActivityKind, ActivityKind> = {
  cards: "visual_cards",
  chain: "concept_map",
  worked: "step_exercise",
  steps: "step_exercise",
  scenario: "scenario",
};

/**
 * A lesson as a short sequence of screens, one at a time:
 *   Big idea → Explore (the concept's activity) → Check (graded quiz) → Remember.
 * The full explanation and the verbatim PDF passage stay one tap away ("progressive disclosure").
 */
export function LessonFlow({
  lesson,
  courseId,
  conceptId,
  glyph,
  sourceLabel,
  nextHref,
  courseHref,
  worldHref,
}: {
  /** The concept's lesson (v2) and its quiz. */
  lesson: LessonContent & { quiz: QuizQuestion[] };
  courseId: string;
  conceptId: string;
  glyph: { kind: GlyphKind; color: GlyphColor };
  /** Already-formatted page reference of the source passage, e.g. "p. 12". */
  sourceLabel: string | null;
  nextHref: string | null;
  courseHref: string;
  /** The Learning World, opened on this concept's station. */
  worldHref: string;
}) {
  const t = useTranslations("lesson");
  const space = useTranslations("space");
  // No verified question → no quiz step (the recap says why).
  const hasQuiz = lesson.quiz.length > 0;
  const steps: Step[] = ["idea", ...(lesson.activity ? (["explore"] as const) : []), ...(hasQuiz ? (["check"] as const) : []), "recap"];
  const [index, setIndex] = useState(0);
  const [summary, setSummary] = useState<QuizSummary | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const step = steps[index];

  // Move focus to the new step's heading (keyboard & screen readers), but not on first render.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
    moved.current = true;
  }, [index]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(steps.length - 1, i)));

  const details = (
    <MoreInfo explanation={lesson.explanation} source={lesson.source?.excerpt ?? null} sourceLabel={sourceLabel} />
  );

  return (
    <div className="grid gap-6">
      {/* Step tracker: finished steps can be revisited. */}
      <nav aria-label={t("flow.stepOf", { index: String(index + 1), total: String(steps.length), name: t(`flow.steps.${step}`) })}>
        <ol className="grid grid-flow-col items-start gap-2">
          {steps.map((s, i) => (
            <li key={s} className="relative">
              {i > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-4 h-0.5 w-[calc(100%-2.5rem)] -translate-y-1/2 rounded-full transition-colors duration-500 [inset-inline-end:calc(50%+1.25rem)]",
                    i <= index ? "bg-sage" : "bg-forest/12",
                  )}
                />
              )}
              <button
                type="button"
                onClick={() => go(i)}
                disabled={i > index}
                aria-current={i === index ? "step" : undefined}
                className="group grid w-full justify-items-center gap-1.5 text-center disabled:cursor-default"
              >
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full border-2 text-xs font-bold transition-[background-color,border-color,color,transform] duration-300",
                    i < index
                      ? "border-sage bg-sage text-forest group-hover:scale-105"
                      : i === index
                        ? "border-forest bg-forest text-cream shadow-soft"
                        : "border-forest/15 bg-paper text-ink-muted",
                  )}
                >
                  {i < index ? (
                    <svg aria-hidden viewBox="0 0 20 20" className="size-4">
                      <path d="m5 10.5 3.2 3L15 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className={cn("max-w-full truncate text-xs font-semibold", i === index ? "text-forest" : "text-ink-muted")}>
                  {t(`flow.steps.${s}`)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section aria-labelledby="step-heading" className="grid min-h-72 content-start gap-5 rounded-lg border border-line bg-paper p-5 sm:p-8">
        <h2 id="step-heading" ref={heading} tabIndex={-1} className="sr-only">
          {t("flow.stepOf", { index: String(index + 1), total: String(steps.length), name: t(`flow.steps.${step}`) })}
        </h2>

        {step === "idea" && (
          <div key="idea" className="grid gap-6 motion-safe:animate-rise">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
              <GeoGlyph kind={glyph.kind} color={glyph.color} className="size-11 shrink-0 sm:size-16" />
              <p dir="auto" className="font-display text-xl leading-snug font-bold sm:text-3xl">
                {lesson.bigIdea}
              </p>
            </div>
            {details}
          </div>
        )}

        {step === "explore" && lesson.activity && (
          <div key="explore" className="grid gap-2 motion-safe:animate-rise">
            <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
              {space(`activityKinds.${activityLabel[lesson.activity.kind]}`)}
            </p>
            <Activity activity={lesson.activity} />
          </div>
        )}

        {step === "check" && (
          <div key="check" className="motion-safe:animate-rise">
            <LessonQuiz
              courseId={courseId}
              conceptId={conceptId}
              questions={lesson.quiz}
              nextHref={nextHref}
              courseHref={courseHref}
              onDone={(s) => {
                setSummary(s);
                go(steps.indexOf("recap"));
              }}
            />
          </div>
        )}

        {step === "recap" && (
          <div key="recap" className="grid gap-5 motion-safe:animate-rise">
            <p className="font-display text-xl font-bold">{t("flow.recapTitle")}</p>
            <ul className="grid gap-2">
              {[lesson.bigIdea, ...lesson.keyPoints].map((point, i) => (
                <li key={i} className="flex items-start gap-3 rounded-md bg-sage-wash p-3">
                  <svg aria-hidden viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-forest">
                    <path d="m5 10.5 3.2 3L15 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span dir="auto">{point}</span>
                </li>
              ))}
            </ul>
            {summary?.mastery && (
              <div className="grid max-w-md gap-2">
                <p className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{t("masteryLabel")}</span>
                  <span className="font-semibold">
                    {space(`mastery.${summary.mastery.status}`)} · {space("percent", { value: String(summary.mastery.percent) })}
                  </span>
                </p>
                <ProgressBar
                  value={summary.mastery.percent}
                  label={t("masteryLabel")}
                  tone={({ not_started: "forest", in_progress: "butter", mastered: "sage", needs_review: "coral" } as const)[summary.mastery.status]}
                />
              </div>
            )}
            {details}
            <div className="flex flex-wrap gap-3">
              {nextHref ? (
                <Link href={nextHref} className={buttonClasses({})}>
                  <span>{t("next")}</span>
                  <ArrowIcon />
                </Link>
              ) : (
                <Link href={courseHref} className={buttonClasses({})}>
                  {t("finish")}
                </Link>
              )}
              <Link href={worldHref} className={buttonClasses({ variant: "outline" })}>
                <GeoGlyph kind="diamond" color="sage" className="size-4" />
                <span>{t("flow.toWorld")}</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Step navigation (the quiz moves on by itself once answered). */}
      {step !== "check" && step !== "recap" && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className={buttonClasses({ variant: "ghost", className: index === 0 ? "invisible" : undefined })}
          >
            <ArrowIcon direction="back" />
            <span>{t("flow.backStep")}</span>
          </button>
          <button type="button" onClick={() => go(index + 1)} className={buttonClasses({})}>
            <span>{t("flow.continue")}</span>
            <ArrowIcon />
          </button>
        </div>
      )}
    </div>
  );
}

/** Progressive disclosure: the full explanation and the PDF passage, closed by default. */
function MoreInfo({ explanation, source, sourceLabel }: { explanation: string; source: string | null; sourceLabel: string | null }) {
  const t = useTranslations("lesson.flow");
  if (!explanation && !source) return null;
  return (
    <div className="grid gap-2">
      {explanation && (
        <Disclosure label={t("explainMore")}>
          <p dir="auto" className="leading-relaxed">
            {explanation}
          </p>
        </Disclosure>
      )}
      {source && (
        <Disclosure label={t("seeInPdf", { pages: sourceLabel ?? "" })}>
          <blockquote dir="auto" className="border-s-4 border-butter ps-4 leading-relaxed text-forest/85 italic">
            {source}
          </blockquote>
        </Disclosure>
      )}
    </div>
  );
}

function Disclosure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-md border border-line bg-cream/60">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
        {label}
        <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0 transition-transform group-open:rotate-180">
          <path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-4 pb-4 text-sm">{children}</div>
    </details>
  );
}
