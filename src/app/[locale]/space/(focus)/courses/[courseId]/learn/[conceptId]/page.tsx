import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLessonView } from "@/features/learning/queries";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Skeleton } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ConceptTypeTag, MasteryPill, PageRef, conceptGlyph } from "@/components/space/ConceptBits";
import { LessonFlow } from "@/components/lesson/LessonFlow";

type Props = PageProps<"/[locale]/space/courses/[courseId]/learn/[conceptId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseId, conceptId } = await params;
  const view = await getLessonView(decodeURIComponent(courseId), decodeURIComponent(conceptId));
  const space = await getTranslations("space.meta");
  const t = await getTranslations("lesson");
  return { title: space("title", { page: view?.concept.title ?? t("meta") }) };
}

export default function LessonPage({ params }: Props) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <LessonBody params={params} />
    </Suspense>
  );
}

async function LessonBody({ params }: Pick<Props, "params">) {
  const { courseId, conceptId } = await params;
  const view = await getLessonView(decodeURIComponent(courseId), decodeURIComponent(conceptId));
  if (!view) notFound();
  const { course, chapter, concept, lesson, progress, next, position } = view;
  const t = await getTranslations("lesson");
  const space = await getTranslations("space");
  const sourcePages = lesson.source?.pages ?? null;
  const pageLabel = (p: { from: number; to: number }) =>
    p.from === p.to ? space("pageSingle", { page: String(p.from) }) : space("pageRange", { from: String(p.from), to: String(p.to) });
  const courseHref = `${routes.space.course(course.id)}#concept-${concept.id}`;
  const glyph = conceptGlyph[concept.type];

  return (
    <>
      {/* Slim focus-mode bar: back · course · position · source */}
      <header className="sticky top-0 z-10 border-b border-line bg-cream/90 backdrop-blur">
        <Container className="flex h-16 items-center gap-4">
          <Link
            href={courseHref}
            className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest"
          >
            <ArrowIcon direction="back" />
            {t("back")}
          </Link>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{course.title}</p>
          <p className="hidden shrink-0 text-xs font-semibold text-ink-muted sm:block">
            {t("position", { index: String(position.index), total: String(position.total) })}
          </p>
          <Link
            href={routes.space.world(course.id, concept.id)}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-line bg-paper px-3.5 text-xs font-semibold transition-colors hover:border-forest/40"
          >
            <GeoGlyph kind="diamond" color="sage" className="size-3.5" />
            {t("worldLink")}
          </Link>
        </Container>
        <ProgressBar
          value={(position.index / position.total) * 100}
          label={t("position", { index: String(position.index), total: String(position.total) })}
          size="sm"
          className="rounded-none"
        />
      </header>

      <main id="main" className="py-10 sm:py-14">
        <Container>
          <div className="mx-auto grid max-w-3xl gap-8">
          <div className="grid gap-3">
            <p dir="auto" className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
              {chapter.title}
            </p>
            <h1 dir="auto" className="text-display-md">
              {concept.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
              <ConceptTypeTag type={concept.type} />
              <span>
                {t("source")}: <PageRef pages={concept.sourcePages} labels={course.analysis?.pageLabels} />
              </span>
              {progress && <MasteryPill status={progress.status} />}
              {lesson.verification?.status === "verified" && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest">
                  <svg aria-hidden viewBox="0 0 20 20" className="size-4 text-sage">
                    <circle cx="10" cy="10" r="8" fill="currentColor" />
                    <path d="m6.5 10.3 2.3 2.2 4.7-4.8" fill="none" stroke="#142b25" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {t("verification.verified")}
                </span>
              )}
            </div>
          </div>

          {lesson.verification?.status === "partial" && (
            <Notice tone="warning" title={t("verification.partialTitle")}>
              {t("verification.partialBody", { count: lesson.verification.removed })}
            </Notice>
          )}
          {lesson.verification?.status === "unverified" && (
            <Notice tone="error" title={t("verification.unverifiedTitle")}>
              {t("verification.unverifiedBody", { pages: pageLabel(concept.sourcePages) })}
            </Notice>
          )}

          <LessonFlow
            key={concept.id}
            lesson={lesson}
            courseId={course.id}
            conceptId={concept.id}
            glyph={glyph}
            sourceLabel={sourcePages ? pageLabel(sourcePages) : null}
            nextHref={next ? routes.space.learn(course.id, next.id) : null}
            courseHref={courseHref}
            worldHref={routes.space.world(course.id, concept.id)}
            pagesLabel={pageLabel(concept.sourcePages)}
          />
          </div>
        </Container>
      </main>
    </>
  );
}

function LessonSkeleton() {
  return (
    <div className="mx-auto grid max-w-3xl gap-8 px-4 py-14">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-48 rounded-lg" />
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}
