import { getFormatter, getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { getRecentActivity } from "@/features/activity/queries";
import { getCourses } from "@/features/courses/queries";
import { getContinueLearning, getProgressSummary, getRecommendation } from "@/features/progress/queries";
import { getLearningContext } from "@/features/context";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Card, CardHeader } from "@/components/ui/Card";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SpaceIcon } from "@/components/space/SpaceIcon";
import { ConceptTypeTag, PageRef, SampleLabel, masteryBar } from "@/components/space/ConceptBits";
import type { MasteryStatus } from "@/types/domain";

const conceptHref = (courseId: string, conceptId: string) => `${routes.space.course(courseId)}#concept-${conceptId}`;

const cardLink =
  "inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline";

/* ---------------------------------------------------------------- greeting */

export async function Greeting() {
  const t = await getTranslations("overview");
  const { source } = await getLearningContext();
  const profile = await source.getProfile();
  return (
    <header className="grid gap-2">
      <h1 className="text-display-md">{t("greeting", { name: profile.displayName })}</h1>
      <p className="text-ink-muted">{t("subtitle")}</p>
    </header>
  );
}

/* -------------------------------------------------------- continue learning */

export async function ContinueLearningCard() {
  const t = await getTranslations("overview.continue");
  const space = await getTranslations("space");
  const [item, { isDemo }] = await Promise.all([getContinueLearning(), getLearningContext()]);
  if (!item) return null;
  const percent = item.progress?.masteryPercent ?? 0;

  return (
    <section
      aria-labelledby="continue-title"
      className="on-dark relative isolate flex flex-col justify-between gap-8 overflow-hidden rounded-xl bg-forest p-7 text-cream sm:p-9 lg:col-span-2"
    >
      <GeoGlyph kind="torus" color="butter" className="absolute -end-14 -bottom-20 -z-10 size-56 opacity-[0.12]" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="continue-title" className="text-sm font-semibold tracking-[0.14em] text-sage uppercase">
          {t("title")}
        </h2>
        {isDemo && (
          <span className="rounded-full border border-dashed border-cream/30 px-2.5 py-1 text-xs font-semibold text-cream/80">
            {space("demo.sample")}
          </span>
        )}
      </div>
      <div>
        <p className="text-sm text-cream/70">{item.concept.courseTitle}</p>
        <p className="mt-1 font-display text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)] leading-tight font-bold">
          {item.concept.title}
        </p>
        <p className="mt-3 max-w-lg text-cream/75">{item.concept.summary}</p>
      </div>
      <div className="grid gap-5 sm:flex sm:items-end sm:justify-between">
        <div className="grid w-full max-w-xs gap-2">
          <span className="text-sm text-cream/80">{t("progress", { value: String(percent) })}</span>
          <div className="h-2 overflow-hidden rounded-full bg-cream/15">
            <div style={{ width: `${percent}%` }} className="h-full origin-left animate-grow rounded-full bg-butter rtl:origin-right" />
          </div>
        </div>
        <Link
          href={conceptHref(item.courseId, item.concept.id)}
          className="group inline-flex h-12 w-fit shrink-0 items-center gap-2.5 rounded-full bg-butter px-6 font-semibold whitespace-nowrap text-forest shadow-soft transition-shadow hover:shadow-lift"
        >
          {t("cta")}
          <ArrowIcon className="transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ quick actions */

export async function QuickActions() {
  const t = await getTranslations("overview.quick");
  const courses = await getCourses();

  const actions = [
    { href: routes.space.upload, icon: "upload" as const, title: t("upload"), hint: t("uploadHint"), accent: true },
    {
      href: routes.space.courses,
      icon: "courses" as const,
      title: t("courses"),
      hint: t("coursesHint", { count: courses.length }),
      accent: false,
    },
  ];

  return (
    <section aria-labelledby="quick-title" className="grid content-start gap-3">
      <h2 id="quick-title" className="sr-only">
        {t("title")}
      </h2>
      {actions.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          className="group flex items-center gap-4 rounded-lg border border-line bg-paper p-5 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-forest/25 hover:shadow-soft"
        >
          <span
            className={`grid size-12 shrink-0 place-items-center rounded-md ${a.accent ? "bg-butter" : "bg-sage-wash"}`}
          >
            <SpaceIcon name={a.icon} className="size-6" />
          </span>
          <span className="grid flex-1 gap-0.5">
            <span className="font-display text-lg font-bold">{a.title}</span>
            <span className="text-sm text-ink-muted">{a.hint}</span>
          </span>
          <ArrowIcon className="text-ink-muted transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
        </Link>
      ))}
    </section>
  );
}

/* --------------------------------------------------------- progress snapshot */

const snapshotStatuses: MasteryStatus[] = ["mastered", "in_progress", "needs_review"];

export async function ProgressSnapshot() {
  const t = await getTranslations("overview.snapshot");
  const mastery = await getTranslations("space.mastery");
  const [summary, { isDemo }] = await Promise.all([getProgressSummary(), getLearningContext()]);

  return (
    <Card aria-labelledby="snapshot-title">
      <CardHeader id="snapshot-title" title={t("title")} action={<SampleLabel show={isDemo} />} />
      <dl className="grid grid-cols-3 gap-3">
        {snapshotStatuses.map((s) => (
          <div key={s} className="grid gap-2 rounded-md bg-cream p-3">
            <dt className="order-2 text-xs leading-tight font-medium text-ink-muted">{mastery(s)}</dt>
            <dd className="order-1 flex items-center gap-2 font-display text-3xl font-bold">
              <span aria-hidden className={`size-2.5 rounded-full ${dotColor[masteryBar[s]]}`} />
              {summary[s]}
            </dd>
          </div>
        ))}
      </dl>
      <Link href={routes.space.progress} className={`${cardLink} mt-5`}>
        {t("viewAll")}
        <ArrowIcon />
      </Link>
    </Card>
  );
}

const dotColor = { forest: "bg-forest", sage: "bg-sage", butter: "bg-butter", coral: "bg-coral" };

/* --------------------------------------------------------- recommended next */

export async function RecommendedNext() {
  const t = await getTranslations("overview.recommended");
  const [rec, { isDemo }] = await Promise.all([getRecommendation(), getLearningContext()]);
  if (!rec) return null;

  return (
    <Card aria-labelledby="recommended-title" className="flex flex-col">
      <CardHeader id="recommended-title" title={t("title")} action={<SampleLabel show={isDemo} />} />
      <p className="text-sm text-ink-muted">{t(`reasons.${rec.reason}`)}</p>
      <p className="mt-3 font-display text-xl font-bold">{rec.concept.title}</p>
      <p className="mt-1 text-sm text-ink-muted">{rec.concept.courseTitle}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ConceptTypeTag type={rec.concept.type} />
        <span className="text-xs text-ink-muted">
          <PageRef pages={rec.concept.sourcePages} />
        </span>
      </div>
      {rec.progress && (
        <ProgressBar
          value={rec.progress.masteryPercent}
          label={rec.concept.title}
          tone={masteryBar[rec.progress.status]}
          className="mt-4"
        />
      )}
      <Link href={conceptHref(rec.courseId, rec.concept.id)} className={`${cardLink} mt-auto pt-5`}>
        {t("cta")}
        <ArrowIcon />
      </Link>
    </Card>
  );
}

/* ---------------------------------------------------------- recent activity */

export async function RecentActivity() {
  const t = await getTranslations("overview.activity");
  const format = await getFormatter();
  const [events, { isDemo }] = await Promise.all([getRecentActivity(5), getLearningContext()]);

  return (
    <Card aria-labelledby="activity-title">
      <CardHeader id="activity-title" title={t("title")} action={<SampleLabel show={isDemo} />} />
      <ol className="grid gap-4">
        {events.map((e) => (
          <li key={e.id} className="flex gap-3">
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-sage" />
            <div className="grid gap-0.5">
              <p className="text-sm font-medium">
                {t(`events.${e.type}`, { course: e.courseTitle ?? "", concept: e.conceptTitle ?? "" })}
              </p>
              <time dateTime={e.occurredAt} className="text-xs text-ink-muted">
                {format.dateTime(new Date(e.occurredAt), "short")}
              </time>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
