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
  masteryBar,
} from "@/components/space/ConceptBits";
import { ProcessingWatcher } from "./ProcessingWatcher";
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
            <GeoGlyph kind={course.analysis.engine === "claude" ? "sphere" : "cube"} color="sage" className="size-4" />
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
        <GeoGlyph kind="torus" color="butter" className="size-10 shrink-0" />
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

      <section aria-labelledby="structure-title" className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="structure-title" className="font-display text-xl font-bold">
            {t("summaryTitle")}
          </h2>
          <SampleLabel show={isDemo && sample} />
        </div>

        <ol className="grid gap-5">
          {course.chapters.map((chapter) => {
            const mastered = chapter.concepts.filter((c) => progressByConcept.get(c.id)?.status === "mastered").length;
            return (
              <li key={chapter.id}>
                <Card aria-labelledby={`chapter-${chapter.id}`} padded={false}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-line p-5 sm:px-7">
                    <div className="grid gap-1">
                      <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
                        {t("chapter", { index: String(chapter.index) })}
                      </p>
                      <h3 id={`chapter-${chapter.id}`} className="font-display text-lg font-bold">
                        {chapter.title}
                      </h3>
                    </div>
                    <p className="flex flex-wrap gap-x-4 text-sm text-ink-muted">
                      <PageRef pages={chapter.pages} />
                      <span>{t("conceptsIn", { count: chapter.concepts.length })}</span>
                      <span>
                        {t("masteredCount", { mastered: String(mastered), total: String(chapter.concepts.length) })}
                      </span>
                    </p>
                  </div>
                  <ul className="divide-y divide-line">
                    {chapter.concepts.map((concept) => {
                      const progress = progressByConcept.get(concept.id);
                      return (
                        <li
                          key={concept.id}
                          id={`concept-${concept.id}`}
                          className="grid scroll-mt-24 gap-3 p-5 target:bg-butter-wash sm:grid-cols-[minmax(0,1fr)_13rem] sm:gap-8 sm:px-7"
                        >
                          <div className="grid gap-1.5">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                              <ConceptTypeTag type={concept.type} />
                              <span className="text-xs text-ink-muted">
                                {t("source")}: <PageRef pages={concept.sourcePages} />
                              </span>
                            </div>
                            <h4 className="font-semibold">{concept.title}</h4>
                            <p className="text-sm text-ink-muted">{concept.summary}</p>
                          </div>
                          <div className="grid content-start gap-2">
                            {progress && (
                              <>
                                <MasteryPill status={progress.status} />
                                <ProgressBar
                                  value={progress.masteryPercent}
                                  label={concept.title}
                                  tone={masteryBar[progress.status]}
                                  size="sm"
                                />
                              </>
                            )}
                            {!sample && (
                              <ButtonLink
                                href={routes.space.learn(course.id, concept.id)}
                                variant={progress?.status === "mastered" ? "ghost" : "outline"}
                                className="mt-1 w-fit"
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
