import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getCourseWithProgress } from "@/features/courses/queries";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Skeleton } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { InfoIcon, Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ConceptTypeTag, PageRef, conceptGlyph } from "@/components/space/ConceptBits";
import { LessonFlow } from "@/components/lesson/LessonFlow";
import type { Course, ID, LessonContent, PageRange } from "@/types/domain";

type Props = PageProps<"/[locale]/space/courses/[courseId]/learn/[conceptId]">;

/** The concept, its chapter, its position and the next concept in reading order. */
function locate(course: Course, conceptId: ID) {
  const flat = course.chapters.flatMap((chapter) => chapter.concepts.map((concept) => ({ chapter, concept })));
  const position = flat.findIndex((x) => x.concept.id === conceptId);
  if (position === -1) return null;
  return { ...flat[position], index: position + 1, total: flat.length, next: flat[position + 1]?.concept ?? null };
}

async function load(params: Props["params"]) {
  const { courseId, conceptId } = await params;
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  const found = data && data.course.status === "ready" ? locate(data.course, decodeURIComponent(conceptId)) : null;
  return data && found ? { course: data.course, ...found } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await load(params);
  const space = await getTranslations("space.meta");
  const t = await getTranslations("lesson");
  return { title: space("title", { page: view ? `${view.concept.title} · ${view.course.title}` : t("meta") }) };
}

export default function LessonPage({ params }: Props) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <LessonBody params={params} />
    </Suspense>
  );
}

/**
 * A step-by-step lesson (the frontend team's design): Big idea → Explore → Check → Remember,
 * with the content our backend generated (lessons v2). Courses made before v2 have no lesson
 * yet: their summary becomes the big idea, and the quiz still works.
 */
async function LessonBody({ params }: Pick<Props, "params">) {
  const view = await load(params);
  if (!view) notFound();
  const { course, chapter, concept, index, total, next } = view;
  const t = await getTranslations("lesson");
  const space = await getTranslations("space");
  const pageLabel = (p: PageRange) =>
    p.from === p.to ? space("pageSingle", { page: String(p.from) }) : space("pageRange", { from: String(p.from), to: String(p.to) });
  const courseHref = `${routes.space.course(course.id)}#concept-${concept.id}`;
  const glyph = concept.type ? conceptGlyph[concept.type] : ({ kind: "cube", color: "sage" } as const);
  const lesson: LessonContent = concept.lesson ?? {
    bigIdea: concept.summary,
    activity: null,
    keyPoints: [],
    explanation: "",
    source: null,
  };
  const position = t("position", { index: String(index), total: String(total) });

  return (
    <>
      {/* Slim focus-mode bar: back · course · position · world */}
      <header className="sticky top-0 z-10 border-b border-line bg-cream/90 backdrop-blur">
        <Container className="flex h-16 items-center gap-4">
          <Link
            href={courseHref}
            className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest"
          >
            <ArrowIcon direction="back" />
            <span className="hidden sm:inline">{t("back")}</span>
          </Link>
          <p dir="auto" className="min-w-0 flex-1 truncate text-sm font-semibold">
            {course.title}
          </p>
          <p className="hidden shrink-0 text-xs font-semibold text-ink-muted sm:block">{position}</p>
          <Link
            href={routes.space.world(course.id, concept.id)}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-line bg-paper px-3.5 text-xs font-semibold transition-colors hover:border-forest/40"
          >
            <GeoGlyph kind="diamond" color="sage" className="size-3.5" />
            {t("worldLink")}
          </Link>
        </Container>
        <ProgressBar value={(index / total) * 100} label={position} size="sm" className="rounded-none" />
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
                {concept.sourcePages && (
                  <span>
                    {t("source")}: <PageRef pages={concept.sourcePages} />
                  </span>
                )}
              </div>
            </div>

            {!concept.lesson && concept.quiz.length > 0 && (
              <Notice tone="info" icon={<InfoIcon />}>
                {t("summaryOnly")}
              </Notice>
            )}

            <LessonFlow
              key={concept.id}
              lesson={{ ...lesson, quiz: concept.quiz }}
              courseId={course.id}
              conceptId={concept.id}
              glyph={glyph}
              sourceLabel={lesson.source ? pageLabel(lesson.source.pages) : null}
              nextHref={next ? routes.space.lesson(course.id, next.id) : null}
              courseHref={courseHref}
              worldHref={routes.space.world(course.id, concept.id)}
            />
            {concept.quiz.length > 0 && <p className="text-xs text-ink-muted">{t("savedLocally")}</p>}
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
