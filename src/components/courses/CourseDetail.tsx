import { getFormatter, getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { InfoIcon, Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  ConceptTypeTag,
  CourseStatusPill,
  MasteryPill,
  PageRef,
  SampleLabel,
  VerificationPill,
  conceptGlyph,
  masteryBar,
} from "@/components/space/ConceptBits";
import { StatusPill } from "@/components/ui/StatusPill";
import { chapterStates, type ChapterState } from "@/features/learning/path";
import { cn } from "@/lib/cn";
import { ProcessingWatcher } from "./ProcessingWatcher";
import { SourceCheck } from "./SourceCheck";
import { ScrollToHash } from "./ScrollToHash";
import { processingSteps, type ConceptProgress, type Course, type ID } from "@/types/domain";

/* ------------------------------------------------------------------ header */

export async function CourseHeader({ course }: { course: Course }) {
  const t = await getTranslations("courses.detail");
  const space = await getTranslations("space");
  const format = await getFormatter();

  const facts = [
    { label: t("sourceFile"), value: <bdi>{course.sourceFileName}</bdi> },
    course.pageCount !== null && { label: t("pages", { count: course.pageCount }), value: null },
    { label: t("added", { date: format.dateTime(new Date(course.createdAt), "short") }), value: null },
    { label: t("language"), value: space(`languages.${course.learningLanguage}`) },
  ].filter(Boolean) as Array<{ label: string; value: React.ReactNode }>;

  return (
    <header className="grid gap-5">
      <Link
        href={routes.space.courses}
        className="inline-flex w-fit items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest"
      >
        <ArrowIcon direction="back" />
        {t("back")}
      </Link>
      <div className="grid gap-3">
        <CourseStatusPill status={course.status} />
        <h1 className="text-display-md">{course.title}</h1>
      </div>
      {course.analysis && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold text-forest">
            <GeoGlyph kind={course.analysis.engine === "gemini" ? "sphere" : "cube"} color="sage" className="size-4" />
            {t(`engine.${course.analysis.engine}`)}
          </span>
          {course.pageCount !== null && course.analysis.pagesAnalyzed < course.pageCount && (
            <span className="text-ink-muted">{t("partial", { count: course.analysis.pagesAnalyzed })}</span>
          )}
        </p>
      )}
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
        {facts.map((f, i) => (
          <li key={i}>
            {f.value === null ? (
              f.label
            ) : (
              <>
                {f.label}: <span className="font-medium text-forest">{f.value}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </header>
  );
}

/* ----------------------------------------------------------- ready course */

export async function ReadyCourse({
  course,
  progressByConcept,
  isDemo,
}: {
  course: Course;
  progressByConcept: Map<ID, ConceptProgress>;
  isDemo: boolean;
}) {
  const t = await getTranslations("courses.detail");
  const world = await getTranslations("lesson.world");
  const space = await getTranslations("space");
  const states = chapterStates(course.chapters, progressByConcept);
  const sample = course.isSample === true;
  const path = course.chapters.flatMap((ch) => ch.concepts);
  const started = path.some((c) => (progressByConcept.get(c.id)?.attemptCount ?? 0) > 0);
  // Where "Start/Continue learning" goes: first concept that isn't mastered yet (else the first one).
  const nextConcept = path.find((c) => progressByConcept.get(c.id)?.status !== "mastered") ?? path[0];

  return (
    <div className="grid gap-8">
      <ScrollToHash />
      <section
        aria-labelledby="learn-title"
        className="on-dark relative isolate flex flex-wrap items-center gap-5 overflow-hidden rounded-lg bg-forest p-6 text-cream sm:p-7"
      >
        <WorldMotif />
        <div className="grid min-w-0 flex-1 basis-72 gap-1.5">
          <h2 id="learn-title" className="font-display text-lg font-bold">
            {t(sample ? "sampleTitle" : "lessonsTitle")}
          </h2>
          <p className="max-w-2xl text-sm text-cream/80">{t(sample ? "sampleBody" : "lessonsBody")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {sample ? (
            <ButtonLink href={routes.space.upload} variant="accent" arrow>
              {t("sampleCta")}
            </ButtonLink>
          ) : (
            nextConcept && (
              <ButtonLink href={routes.space.learn(course.id, nextConcept.id)} variant="accent" arrow>
                {t(started ? "continueLearning" : "startLearning")}
              </ButtonLink>
            )
          )}
          <ButtonLink href={routes.space.world(course.id)} variant="outline">
            {t("exploreWorld")}
          </ButtonLink>
        </div>
      </section>

      {!sample && <SourceCheck course={course} />}

      <section aria-labelledby="structure-title" className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="structure-title" className="font-display text-xl font-bold">
            {t("summaryTitle")}
          </h2>
          <SampleLabel show={isDemo && sample} />
        </div>

        <ol className="grid gap-5">
          {course.chapters.map((chapter, ci) => {
            const mastered = chapter.concepts.filter((c) => progressByConcept.get(c.id)?.status === "mastered").length;
            const state = states[ci];
            const total = chapter.concepts.length;
            return (
              <li key={chapter.id}>
                <Card aria-labelledby={`chapter-${chapter.id}`} padded={false} className={cn(state === "locked" && "bg-paper/60")}>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line p-5 sm:px-7">
                    <ChapterRing index={chapter.index} share={total ? mastered / total : 0} state={state} />
                    <div className="grid min-w-0 flex-1 basis-56 gap-1">
                      <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
                        {t("chapter", { index: String(chapter.index) })}
                      </p>
                      <h3 id={`chapter-${chapter.id}`} dir="auto" className="font-display text-lg leading-snug font-bold">
                        {chapter.title}
                      </h3>
                      <p className="flex flex-wrap gap-x-4 text-sm text-ink-muted">
                        <PageRef pages={chapter.pages} />
                        <span>{t("conceptsIn", { count: total })}</span>
                        <span>{t("masteredCount", { mastered: String(mastered), total: String(total) })}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusPill tone={state === "completed" ? "sage" : state === "locked" ? "neutral" : "butter"} dot={state !== "locked"}>
                        {state === "locked" && (
                          <svg aria-hidden viewBox="0 0 16 16" className="size-3">
                            <rect x="3" y="7" width="10" height="7" rx="1.6" fill="currentColor" />
                            <path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" fill="none" stroke="currentColor" strokeWidth="1.6" />
                          </svg>
                        )}
                        {world(`chapterState.${state}`)}
                      </StatusPill>
                      {chapter.concepts[0] && (
                        <Link
                          href={routes.space.world(course.id, chapter.concepts[0].id)}
                          className="inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-forest underline-offset-4 hover:underline"
                        >
                          <GeoGlyph kind="diamond" color="sage" className="size-3.5" />
                          {t("viewInWorld")}
                        </Link>
                      )}
                    </div>
                    {state === "locked" && ci > 0 && (
                      <p className="basis-full text-sm text-ink-muted">
                        {world("lockedHint", { index: String(course.chapters[ci - 1].index) })}
                      </p>
                    )}
                  </div>
                  <ul className="divide-y divide-line">
                    {chapter.concepts.map((concept) => {
                      const progress = progressByConcept.get(concept.id);
                      const g = conceptGlyph[concept.type];
                      return (
                        <li
                          key={concept.id}
                          id={`concept-${concept.id}`}
                          className="grid scroll-mt-24 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 p-5 transition-colors target:bg-butter-wash sm:grid-cols-[auto_minmax(0,1fr)_12rem] sm:gap-x-6 sm:px-7"
                        >
                          <span aria-hidden className="grid size-11 place-items-center rounded-md bg-cream">
                            <GeoGlyph kind={g.kind} color={g.color} className="size-6" />
                          </span>
                          <div className="grid min-w-0 gap-1">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                              <ConceptTypeTag type={concept.type} />
                              <VerificationPill status={concept.verification} />
                              <span className="text-xs text-ink-muted">
                                {t("source")}: <PageRef pages={concept.sourcePages} labels={course.analysis?.pageLabels} />
                              </span>
                            </div>
                            <h4 dir="auto" className="font-semibold">
                              {concept.title}
                            </h4>
                            <p dir="auto" className="line-clamp-2 text-sm text-ink-muted">
                              {concept.summary}
                            </p>
                          </div>
                          <div className="col-start-2 grid content-start gap-2 sm:col-start-auto">
                            {progress && (
                              <div className="grid gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <MasteryPill status={progress.status} />
                                  {progress.status !== "not_started" && (
                                    <span className="text-xs font-semibold text-ink-muted tabular-nums">
                                      {space("percent", { value: String(progress.masteryPercent) })}
                                    </span>
                                  )}
                                </div>
                                <ProgressBar value={progress.masteryPercent} label={concept.title} tone={masteryBar[progress.status]} size="sm" />
                              </div>
                            )}
                            {!sample && (
                              <ButtonLink
                                href={routes.space.learn(course.id, concept.id)}
                                variant={progress?.status === "mastered" ? "ghost" : "outline"}
                                className="w-fit"
                                arrow
                              >
                                {t(
                                  progress?.status === "mastered"
                                    ? "relearn"
                                    : progress?.status === "needs_review"
                                      ? "review"
                                      : "learn",
                                )}
                                <span className="sr-only">: {concept.title}</span>
                              </ButtonLink>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

/* ------------------------------------------------------ processing course */

export async function ProcessingCourse({ course, isDemo }: { course: Course; isDemo: boolean }) {
  const t = await getTranslations("courses.detail");
  const steps = await getTranslations("space.steps");
  const currentIndex = course.processing ? processingSteps.indexOf(course.processing.step) : -1;

  return (
    <Card aria-labelledby="processing-title" className="grid gap-6">
      <div className="grid gap-2">
        <h2 id="processing-title" className="font-display text-xl font-bold">
          {t("processingTitle")}
        </h2>
        <p className="text-ink-muted">{t("processingBody")}</p>
      </div>
      <ol className="grid gap-3">
        {processingSteps.map((step, i) => {
          const state = i < currentIndex ? "done" : i === currentIndex ? "current" : "pending";
          return (
            <li
              key={step}
              aria-current={state === "current" ? "step" : undefined}
              className="flex items-center gap-4 rounded-md border border-line p-4"
            >
              <StepMarker state={state} index={i + 1} />
              <span className={state === "pending" ? "flex-1 text-ink-muted" : "flex-1 font-semibold"}>
                {steps(step)}
              </span>
              <span className="text-xs font-semibold text-ink-muted">
                {t(state === "done" ? "stepDone" : state === "current" ? "stepCurrent" : "stepPending")}
              </span>
            </li>
          );
        })}
      </ol>
      {isDemo && course.isSample ? (
        <Notice tone="info" icon={<InfoIcon />}>
          {t("processingDemo")}
        </Notice>
      ) : (
        <ProcessingWatcher courseId={course.id} step={course.processing?.step ?? null} />
      )}
    </Card>
  );
}

function StepMarker({ state, index }: { state: "done" | "current" | "pending"; index: number }) {
  if (state === "done")
    return (
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-sage text-forest">
        <svg viewBox="0 0 20 20" className="size-4">
          <path d="m5 10.5 3.2 3L15 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  return (
    <span
      aria-hidden
      className={
        state === "current"
          ? "grid size-8 shrink-0 place-items-center rounded-full bg-butter font-display text-sm font-bold ring-4 ring-butter-wash"
          : "grid size-8 shrink-0 place-items-center rounded-full border border-line font-display text-sm text-ink-muted"
      }
    >
      {index}
    </span>
  );
}

/* --------------------------------------------------------- failed course */

export async function FailedCourse({ course }: { course: Course }) {
  const t = await getTranslations("courses.detail");
  const space = await getTranslations("space");
  if (!course.failure) return null;

  return (
    <Card aria-labelledby="failed-title" tone="coral" className="grid gap-5">
      <div className="flex items-start gap-4">
        <GeoGlyph kind="diamond" color="coral" className="size-10 shrink-0" />
        <div className="grid gap-1.5">
          <h2 id="failed-title" className="font-display text-xl font-bold">
            {t("failedTitle")}
          </h2>
          <p className="font-medium">{space(`errors.${course.failure.code}`)}</p>
          <p className="text-sm text-ink-muted">{t("failedAt", { step: space(`steps.${course.failure.step}`) })}</p>
        </div>
      </div>
      <Notice tone="warning" icon={<InfoIcon />}>
        {t("failedHint")}
      </Notice>
      <ButtonLink href={routes.space.upload} className="w-fit" arrow>
        {t("failedCta")}
      </ButtonLink>
    </Card>
  );
}

/* ------------------------------------------------------------ chapter ring */

/** Chapter number inside a ring that fills with the chapter's mastered share. */
function ChapterRing({ index, share, state }: { index: number; share: number; state: ChapterState }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-14 shrink-0 place-items-center">
      <svg aria-hidden viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-forest/10" />
        {share > 0 && (
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${c * share} ${c}`}
            className={state === "completed" ? "stroke-butter" : "stroke-sage"}
          />
        )}
      </svg>
      <span aria-hidden className={cn("font-display text-lg font-bold tabular-nums", state === "locked" && "text-ink-muted")}>
        {String(index).padStart(2, "0")}
      </span>
    </span>
  );
}

/** Three linked hexagonal districts: the Learning World in miniature (decorative). */
function WorldMotif() {
  const hex = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    }).join(" ");
  return (
    <svg aria-hidden viewBox="0 0 92 56" className="h-14 w-[5.75rem] shrink-0">
      <path d="M17 38 46 22 75 30" fill="none" stroke="var(--color-sage)" strokeWidth="2" strokeDasharray="3 3" />
      <polygon points={hex(17, 38, 13)} fill="var(--color-forest-soft)" stroke="var(--color-sage)" strokeWidth="1.5" />
      <polygon points={hex(46, 22, 13)} fill="var(--color-forest-soft)" stroke="var(--color-sage)" strokeWidth="1.5" />
      <polygon points={hex(75, 30, 13)} fill="var(--color-forest-soft)" stroke="var(--color-cream)" strokeOpacity="0.25" strokeWidth="1.5" />
      <circle cx="17" cy="38" r="4" fill="var(--color-sage)" />
      <circle cx="46" cy="22" r="4.5" fill="var(--color-butter)" />
      <circle cx="75" cy="30" r="3.5" fill="none" stroke="var(--color-cream)" strokeOpacity="0.5" strokeDasharray="2 2" />
    </svg>
  );
}
