"use client";

import { useFormatter, useTranslations } from "next-intl";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { masteryOf, useAllCourseResults } from "@/features/learn/localProgress";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Card, CardHeader } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import type { MasteryStatus } from "@/types/domain";

/** One course as the server knows it (from the backend), before any progress. */
export type LocalProgressCourse = {
  id: string;
  title: string;
  concepts: Array<{ id: string; title: string; summary?: string; hasQuiz: boolean }>;
};

const order: MasteryStatus[] = ["mastered", "in_progress", "needs_review", "not_started"];
const dot: Record<MasteryStatus, string> = {
  not_started: "bg-forest/40",
  in_progress: "bg-butter",
  mastered: "bg-sage",
  needs_review: "bg-coral",
};
const tone: Record<MasteryStatus, PillTone> = {
  not_started: "neutral",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};

/**
 * "My Progress" with REAL data: the backend doesn't track progress yet, so the quiz results come
 * from THIS browser (features/learn/localProgress.ts), the same ones the Learning World uses.
 * Mastery rules: ≥ 80 % = mastered, < 50 % = needs review, otherwise in progress.
 */
export function LocalProgressView({ courses }: { courses: LocalProgressCourse[] }) {
  const t = useTranslations("progress");
  const mastery = useTranslations("space.mastery");
  const format = useFormatter();
  const all = useAllCourseResults(courses.map((c) => c.id));

  // Every concept with its status, in course → chapter order.
  const items = courses.flatMap((course) =>
    course.concepts.map((concept) => {
      const result = all[course.id]?.[concept.id];
      return { course, concept, result, ...masteryOf(result) };
    }),
  );

  const count = (s: MasteryStatus) => items.filter((i) => i.status === s).length;

  const byCourse = courses.map((course) => {
    const own = items.filter((i) => i.course.id === course.id);
    const percent = own.length ? Math.round(own.reduce((sum, i) => sum + i.percent, 0) / own.length) : 0;
    return { course, percent };
  });

  // Suggested next: the first concept with a quiz that isn't mastered yet.
  const next = items.find((i) => i.concept.hasQuiz && i.status !== "mastered") ?? null;

  const attempts = items
    .filter((i) => i.result)
    .sort((a, b) => (b.result!.at > a.result!.at ? 1 : -1))
    .slice(0, 6);

  return (
    <div className="grid gap-10">
      {/* summary */}
      <section aria-labelledby="summary-title" className="grid gap-4">
        <h2 id="summary-title" className="text-sm font-medium text-ink-muted">
          {t("total", { count: items.length })}
        </h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {order.map((s) => (
            <div key={s} className="grid gap-1 rounded-lg border border-line bg-paper p-5">
              <dt className="order-2 flex items-center gap-2 text-sm text-ink-muted">
                <span aria-hidden className={`size-2.5 rounded-full ${dot[s]}`} />
                {mastery(s)}
              </dt>
              <dd className="order-1 font-display text-4xl font-bold">{count(s)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* by course + next activity */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card aria-labelledby="by-course-title">
          <CardHeader id="by-course-title" title={t("byCourse.title")} />
          <ul className="grid gap-6">
            {byCourse.map(({ course, percent }) => (
              <li key={course.id} className="grid gap-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <Link href={routes.space.course(course.id)} dir="auto" className="font-semibold underline-offset-4 hover:underline">
                    {course.title}
                  </Link>
                  <span className="text-sm text-ink-muted">{t("byCourse.average", { value: String(percent) })}</span>
                </div>
                <ProgressBar value={percent} label={course.title} tone="sage" />
              </li>
            ))}
          </ul>
        </Card>

        {next && (
          <section
            aria-labelledby="next-title"
            className="on-dark flex flex-col gap-4 rounded-lg bg-forest p-6 text-cream sm:p-7"
          >
            <h2 id="next-title" className="text-sm font-semibold tracking-[0.14em] text-sage uppercase">
              {t("next.title")}
            </h2>
            <div>
              <p dir="auto" className="font-display text-2xl font-bold">{next.concept.title}</p>
              <p dir="auto" className="mt-1 text-sm text-cream/70">{next.course.title}</p>
            </div>
            <Link
              href={routes.space.lesson(next.course.id, next.concept.id)}
              className="mt-auto inline-flex h-11 w-fit items-center gap-2 rounded-full bg-butter px-5 text-sm font-semibold text-forest"
            >
              {t("next.cta")}
              <ArrowIcon />
            </Link>
          </section>
        )}
      </div>

      {/* concepts by status */}
      <section aria-labelledby="groups-title" className="grid gap-4">
        <h2 id="groups-title" className="font-display text-xl font-bold">
          {t("groups.title")}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {order.map((status) => {
            const list = items.filter((i) => i.status === status);
            return (
              <Card key={status} aria-label={mastery(status)} className="grid content-start gap-4">
                <div className="flex items-center justify-between gap-3">
                  <StatusPill tone={tone[status]}>{mastery(status)}</StatusPill>
                  <span className="font-display text-lg font-bold">{list.length}</span>
                </div>
                {list.length === 0 ? (
                  <p className="text-sm text-ink-muted">{t("groups.empty")}</p>
                ) : (
                  <ul className="grid max-h-96 gap-1 overflow-y-auto">
                    {list.map((i) => (
                      <li key={`${i.course.id}-${i.concept.id}`}>
                        <Link
                          href={routes.space.lesson(i.course.id, i.concept.id)}
                          className="-mx-3 grid gap-1 rounded-md px-3 py-2.5 transition-colors hover:bg-forest/[0.04]"
                        >
                          <span className="flex items-center justify-between gap-3">
                            <span dir="auto" className="font-semibold">{i.concept.title}</span>
                            {i.result && <span className="text-xs text-ink-muted">{i.percent} %</span>}
                          </span>
                          <span dir="auto" className="text-xs text-ink-muted">{i.course.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {/* recent attempts */}
      {attempts.length > 0 && (
        <Card aria-labelledby="attempts-title">
          <CardHeader id="attempts-title" title={t("attempts.title")} />
          <ol className="divide-y divide-line">
            {attempts.map((a) => {
              const passed = a.status !== "needs_review";
              return (
                <li key={`${a.course.id}-${a.concept.id}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    aria-hidden
                    className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${passed ? "bg-sage-wash" : "bg-coral-wash"}`}
                  >
                    {passed ? "✓" : "×"}
                  </span>
                  <div className="grid min-w-0 flex-1 gap-0.5">
                    <p dir="auto" className="truncate text-sm font-semibold">{a.concept.title}</p>
                    <p className="text-xs text-ink-muted">
                      <bdi>{a.result!.score}/{a.result!.total}</bdi> ·{" "}
                      <time dateTime={a.result!.at}>{format.dateTime(new Date(a.result!.at), { day: "numeric", month: "short", year: "numeric", numberingSystem: "latn" })}</time>
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${passed ? "text-forest" : "text-coral-deep"}`}>
                    {t(passed ? "attempts.correct" : "attempts.incorrect")}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}
    </div>
  );
}
