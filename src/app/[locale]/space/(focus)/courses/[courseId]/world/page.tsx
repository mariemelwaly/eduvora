import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getCourseWithProgress } from "@/features/courses/queries";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { conceptGlyph } from "@/components/space/ConceptBits";
import { LocalProgressWorld, type BaseChapter } from "@/components/world/LocalProgressWorld";
import type { StationShape } from "@/three/world";
import type { PageRange } from "@/types/domain";

type Props = PageProps<"/[locale]/space/courses/[courseId]/world">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseId } = await params;
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  const space = await getTranslations("space.meta");
  const t = await getTranslations("lesson.world");
  return { title: space("title", { page: data ? `${t("meta")} · ${data.course.title}` : t("meta") }) };
}

export default function WorldPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-[calc(100dvh-4rem)] w-full rounded-none bg-forest/90" />}>
      <WorldBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * The immersive Learning World (from the frontend team's "pdf-grounding" branch), fed with OUR
 * backend's course. The course is read on every request, so a refresh reloads it from the
 * backend; progress comes from this browser (see LocalProgressWorld).
 */
async function WorldBody({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  if (!data) notFound();
  const { course } = data;
  const t = await getTranslations("lesson");
  const space = await getTranslations("space");
  const pageLabel = (p: PageRange | null) =>
    !p ? null : p.from === p.to ? space("pageSingle", { page: String(p.from) }) : space("pageRange", { from: String(p.from), to: String(p.to) });

  const header = (
    <header className="sticky top-0 z-10 border-b border-line bg-cream/90 backdrop-blur">
      <Container className="flex h-16 items-center gap-4">
        <Link
          href={routes.space.course(course.id)}
          className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest"
        >
          <ArrowIcon direction="back" />
          <span className="hidden sm:inline">{t("back")}</span>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-base font-bold">{t("world.title")}</h1>
          <p dir="auto" className="truncate text-xs text-ink-muted">
            {course.title}
          </p>
        </div>
        <p className="hidden max-w-sm text-end text-xs text-ink-muted lg:block">{t("world.hint")}</p>
      </Container>
    </header>
  );

  if (course.status !== "ready") {
    return (
      <>
        {header}
        <main id="main" className="mx-auto grid max-w-3xl gap-4 px-5 py-14">
          <p>{t("world.notReady")}</p>
          <ButtonLink href={routes.space.course(course.id)} variant="outline" className="w-fit">
            {t("world.notReadyCta")}
          </ButtonLink>
        </main>
      </>
    );
  }

  const chapters: BaseChapter[] = course.chapters.map((ch) => ({
    id: ch.id,
    index: ch.index,
    title: ch.title,
    stations: ch.concepts.map((concept) => ({
      id: concept.id,
      title: concept.title,
      summary: concept.lesson?.bigIdea || concept.summary,
      type: concept.type,
      // Courses made before lessons v2 have no concept type: show them all as cubes.
      shape: (concept.type ? conceptGlyph[concept.type].kind : "cube") as StationShape,
      pages: pageLabel(concept.sourcePages),
      href: routes.space.lesson(course.id, concept.id),
      hasQuiz: concept.quiz.length > 0,
    })),
  }));
  const total = chapters.reduce((n, c) => n + c.stations.length, 0);
  // ?station=<conceptId> (e.g. coming back from a lesson) opens the world on that station.
  const wanted = typeof query.station === "string" ? query.station : null;
  const initialStationId = wanted && chapters.some((c) => c.stations.some((s) => s.id === wanted)) ? wanted : null;

  return (
    <>
      {header}
      <main id="main">
        <LocalProgressWorld
          courseId={course.id}
          chapters={chapters}
          initialStationId={initialStationId}
          label={t("world.label", { count: total, course: course.title })}
        />
      </main>
    </>
  );
}
