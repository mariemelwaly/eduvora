import { getFormatter, getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { getLearningContext } from "@/features/context";
import {
  getProgressByCourse,
  getProgressSummary,
  getRecentAttempts,
  getRecommendation,
} from "@/features/progress/queries";
import { suggestedActivity } from "@/features/progress/suggestedActivity";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Card, CardHeader } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill } from "@/components/ui/StatusPill";
import { ConceptTypeTag, PageRef, SampleLabel, masteryBar, masteryTone } from "@/components/space/ConceptBits";
import type { MasteryStatus } from "@/types/domain";

const order: MasteryStatus[] = ["mastered", "in_progress", "needs_review", "not_started"];
const dot = { forest: "bg-forest/40", sage: "bg-sage", butter: "bg-butter", coral: "bg-coral" };
const conceptHref = (courseId: string, conceptId: string) => `${routes.space.course(courseId)}#concept-${conceptId}`;

/* ------------------------------------------------------------------ summary */

export async function ProgressSummaryRow() {
  const t = await getTranslations("progress");
  const mastery = await getTranslations("space.mastery");
  const [summary, { isDemo }] = await Promise.all([getProgressSummary(), getLearningContext()]);

  return (
    <section aria-labelledby="summary-title" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="summary-title" className="text-sm font-medium text-ink-muted">
          {t("total", { count: summary.totalConcepts })}
        </h2>
        <SampleLabel show={isDemo} />
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {order.map((s) => (
          <div key={s} className="grid gap-1 rounded-lg border border-line bg-paper p-5">
            <dt className="order-2 flex items-center gap-2 text-sm text-ink-muted">
              <span aria-hidden className={`size-2.5 rounded-full ${dot[masteryBar[s]]}`} />
              {mastery(s)}
            </dt>
            <dd className="order-1 font-display text-4xl font-bold">{summary[s]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------------------------------------------------------------- by course */

export async function ProgressByCourse() {
  const t = await getTranslations("progress.byCourse");
  const [courses, { isDemo }] = await Promise.all([getProgressByCourse(), getLearningContext()]);

  return (
    <Card aria-labelledby="by-course-title">
      <CardHeader id="by-course-title" title={t("title")} action={<SampleLabel show={isDemo} />} />
      <ul className="grid gap-6">
        {courses.map(({ course, percent }) => (
          <li key={course.id} className="grid gap-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <Link href={routes.space.course(course.id)} className="font-semibold underline-offset-4 hover:underline">
                {course.title}
              </Link>
              <span className="text-sm text-ink-muted">{t("average", { value: String(percent) })}</span>
            </div>
            <ProgressBar value={percent} label={course.title} tone="sage" />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* --------------------------------------------------------- next activity */

export async function NextActivity() {
  const t = await getTranslations("progress.next");
  const kinds = await getTranslations("space.activityKinds");
  const demo = await getTranslations("space.demo");
  const [rec, { isDemo }] = await Promise.all([getRecommendation(), getLearningContext()]);
  if (!rec) return null;
  const activity = suggestedActivity(rec.concept.type, rec.progress?.status);

  return (
    <section
      aria-labelledby="next-title"
      className="on-dark flex flex-col gap-4 rounded-lg bg-forest p-6 text-cream sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="next-title" className="text-sm font-semibold tracking-[0.14em] text-sage uppercase">
          {t("title")}
        </h2>
        {isDemo && (
          <span className="rounded-full border border-dashed border-cream/30 px-2.5 py-1 text-xs font-semibold text-cream/80">
            {demo("sample")}
          </span>
        )}
      </div>
      <div>
        <p className="font-display text-2xl font-bold">{rec.concept.title}</p>
        <p className="mt-1 text-sm text-cream/70">{rec.concept.courseTitle}</p>
      </div>
      <p className="w-fit rounded-full bg-cream/10 px-3 py-1.5 text-sm">{t("activity", { activity: kinds(activity) })}</p>
      <Link
        href={conceptHref(rec.courseId, rec.concept.id)}
        className="mt-auto inline-flex h-11 w-fit items-center gap-2 rounded-full bg-butter px-5 text-sm font-semibold text-forest"
      >
        {t("cta")}
        <ArrowIcon />
      </Link>
    </section>
  );
}

/* --------------------------------------------------------- concepts by status */

export async function ConceptGroups() {
  const t = await getTranslations("progress.groups");
  const mastery = await getTranslations("space.mastery");
  const [courses, { isDemo }] = await Promise.all([getProgressByCourse(), getLearningContext()]);
  const all = courses.flatMap((c) => c.items).filter((i) => i.concept);

  return (
    <section aria-labelledby="groups-title" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="groups-title" className="font-display text-xl font-bold">
          {t("title")}
        </h2>
        <SampleLabel show={isDemo} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {order.map((status) => {
          const items = all.filter((i) => i.status === status);
          return (
            <Card key={status} aria-label={mastery(status)} className="grid content-start gap-4">
              <div className="flex items-center justify-between gap-3">
                <StatusPill tone={masteryTone[status]}>{mastery(status)}</StatusPill>
                <span className="font-display text-lg font-bold">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <p className="text-sm text-ink-muted">{t("empty")}</p>
              ) : (
                <ul className="grid gap-1">
                  {items.map((i) => (
                    <li key={i.conceptId}>
                      <Link
                        href={conceptHref(i.courseId, i.conceptId)}
                        className="-mx-3 grid gap-1 rounded-md px-3 py-2.5 transition-colors hover:bg-forest/[0.04]"
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="font-semibold">{i.concept!.title}</span>
                          <span className="text-xs text-ink-muted">
                            <PageRef pages={i.concept!.sourcePages} />
                          </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <ConceptTypeTag type={i.concept!.type} />
                          <span className="text-xs text-ink-muted">{i.concept!.courseTitle}</span>
                        </span>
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
  );
}

/* --------------------------------------------------------- recent attempts */

export async function RecentAttempts() {
  const t = await getTranslations("progress.attempts");
  const kinds = await getTranslations("space.activityKinds");
  const format = await getFormatter();
  const [attempts, { isDemo }] = await Promise.all([getRecentAttempts(6), getLearningContext()]);

  return (
    <Card aria-labelledby="attempts-title">
      <CardHeader id="attempts-title" title={t("title")} action={<SampleLabel show={isDemo} />} />
      <ol className="divide-y divide-line">
        {attempts.map((a) => (
          <li key={a.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <span
              aria-hidden
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${a.correct ? "bg-sage-wash" : "bg-coral-wash"}`}
            >
              {a.correct ? "✓" : "×"}
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <p className="truncate text-sm font-semibold">{a.concept?.title}</p>
              <p className="text-xs text-ink-muted">
                {kinds(a.activityKind)} ·{" "}
                <time dateTime={a.attemptedAt}>{format.dateTime(new Date(a.attemptedAt), "short")}</time>
              </p>
            </div>
            <span className={`text-xs font-semibold ${a.correct ? "text-forest" : "text-coral-deep"}`}>
              {t(a.correct ? "correct" : "incorrect")}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
