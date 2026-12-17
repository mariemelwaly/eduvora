"use client";

import { useFormatter, useTranslations } from "next-intl";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { masteryOf, useAllCourseResults } from "@/features/learn/localProgress";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Card, CardHeader } from "@/components/ui/Card";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import type { LocalProgressCourse } from "@/components/progress/LocalProgressView";
import type { MasteryStatus } from "@/types/domain";

const cardLink = "inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline";
const statuses: MasteryStatus[] = ["mastered", "in_progress", "needs_review"];
const dot: Record<MasteryStatus, string> = {
  not_started: "bg-forest",
  in_progress: "bg-butter",
  mastered: "bg-sage",
  needs_review: "bg-coral",
};

/** Every concept of every course with its mastery from THIS browser's quiz results. */
function useItems(courses: LocalProgressCourse[]) {
  const all = useAllCourseResults(courses.map((c) => c.id));
  return courses.flatMap((course) =>
    course.concepts.map((concept) => {
      const result = all[course.id]?.[concept.id];
      return { course, concept, result, ...masteryOf(result) };
    }),
  );
}

/**
 * Overview cards with REAL progress (backend mode): snapshot, recommended next and recent
 * activity, computed from the quiz results saved in this browser — same data as My Progress.
 */
export function LocalOverviewCards({ courses }: { courses: LocalProgressCourse[] }) {
  const t = useTranslations("overview");
  const mastery = useTranslations("space.mastery");
  const format = useFormatter();
  const items = useItems(courses);

  const next = items.find((i) => i.concept.hasQuiz && i.status !== "mastered") ?? null;
  const reason = next?.status === "needs_review" ? "needs_review" : next?.status === "in_progress" ? "continue" : "next_in_path";

  const events = items
    .filter((i) => i.result)
    .sort((a, b) => (b.result!.at > a.result!.at ? 1 : -1))
    .slice(0, 5);

  return (
    <>
      <Card aria-labelledby="snapshot-title">
        <CardHeader id="snapshot-title" title={t("snapshot.title")} />
        <dl className="grid grid-cols-3 gap-3">
          {statuses.map((s) => (
            <div key={s} className="grid gap-2 rounded-md bg-cream p-3">
              <dt className="order-2 text-xs leading-tight font-medium text-ink-muted">{mastery(s)}</dt>
              <dd className="order-1 flex items-center gap-2 font-display text-3xl font-bold">
                <span aria-hidden className={`size-2.5 rounded-full ${dot[s]}`} />
                {items.filter((i) => i.status === s).length}
              </dd>
            </div>
          ))}
        </dl>
        <Link href={routes.space.progress} className={`${cardLink} mt-5`}>
          {t("snapshot.viewAll")}
          <ArrowIcon />
        </Link>
      </Card>

      {next && (
        <Card aria-labelledby="recommended-title" className="flex flex-col">
          <CardHeader id="recommended-title" title={t("recommended.title")} />
          <p className="text-sm text-ink-muted">{t(`recommended.reasons.${reason}`)}</p>
          <p dir="auto" className="mt-3 font-display text-xl font-bold">{next.concept.title}</p>
          <p dir="auto" className="mt-1 text-sm text-ink-muted">{next.course.title}</p>
          <Link href={routes.space.lesson(next.course.id, next.concept.id)} className={`${cardLink} mt-auto pt-5`}>
            {t("recommended.cta")}
            <ArrowIcon />
          </Link>
        </Card>
      )}

      <Card aria-labelledby="activity-title">
        <CardHeader id="activity-title" title={t("activity.title")} />
        {events.length === 0 ? (
          <p className="text-sm text-ink-muted">—</p>
        ) : (
          <ol className="grid gap-4">
            {events.map((e) => (
              <li key={`${e.course.id}-${e.concept.id}`} className="flex gap-3">
                <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${dot[e.status]}`} />
                <div className="grid gap-0.5">
                  <p dir="auto" className="text-sm font-medium">
                    {t(e.status === "mastered" ? "activity.events.concept_mastered" : "activity.events.concept_started", {
                      course: e.course.title,
                      concept: e.concept.title,
                    })}
                  </p>
                  <time dateTime={e.result!.at} className="text-xs text-ink-muted">
                    {format.dateTime(new Date(e.result!.at), { day: "numeric", month: "short", year: "numeric", numberingSystem: "latn" })}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </>
  );
}

/**
 * "Continue learning" (backend mode): the last concept you practised that isn't mastered yet,
 * otherwise the next concept of your path. Fills the big card at the top of the Overview.
 */
export function LocalContinueCard({ courses }: { courses: LocalProgressCourse[] }) {
  const t = useTranslations("overview.continue");
  const items = useItems(courses);

  const lastTried = items
    .filter((i) => i.result && i.status !== "mastered")
    .sort((a, b) => (b.result!.at > a.result!.at ? 1 : -1))[0];
  const item = lastTried ?? items.find((i) => i.concept.hasQuiz && i.status !== "mastered") ?? items[0];
  if (!item) return null;

  return (
    <section
      aria-labelledby="continue-title"
      className="on-dark relative isolate flex flex-col justify-between gap-8 overflow-hidden rounded-xl bg-forest p-7 text-cream sm:p-9 lg:col-span-2"
    >
      <GeoGlyph kind="torus" color="butter" className="absolute -end-14 -bottom-20 -z-10 size-56 opacity-[0.12]" />
      <h2 id="continue-title" className="text-sm font-semibold tracking-[0.14em] text-sage uppercase">
        {t("title")}
      </h2>
      <div>
        <p dir="auto" className="text-sm text-cream/70">{item.course.title}</p>
        <p dir="auto" className="mt-1 font-display text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)] leading-tight font-bold">
          {item.concept.title}
        </p>
        {item.concept.summary && <p dir="auto" className="mt-3 max-w-lg text-cream/75">{item.concept.summary}</p>}
      </div>
      <div className="grid gap-5 sm:flex sm:items-end sm:justify-between">
        <div className="grid w-full max-w-xs gap-2">
          <span className="text-sm text-cream/80">{t("progress", { value: String(item.percent) })}</span>
          <div className="h-2 overflow-hidden rounded-full bg-cream/15">
            <div style={{ width: `${item.percent}%` }} className="h-full origin-left animate-grow rounded-full bg-butter rtl:origin-right" />
          </div>
        </div>
        <Link
          href={routes.space.lesson(item.course.id, item.concept.id)}
          className="group inline-flex h-12 w-fit shrink-0 items-center gap-2.5 rounded-full bg-butter px-6 font-semibold whitespace-nowrap text-forest shadow-soft transition-shadow hover:shadow-lift"
        >
          {t("cta")}
          <ArrowIcon className="transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
        </Link>
      </div>
    </section>
  );
}
