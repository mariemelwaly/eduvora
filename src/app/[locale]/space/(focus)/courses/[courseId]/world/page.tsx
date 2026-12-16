import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLearningContext } from "@/features/context";
import { getCourseWithProgress } from "@/features/courses/queries";
import { conceptHref, hasLessons } from "@/features/learning/links";
import { getCourseLessons } from "@/features/learning/queries";
import { courseText } from "@/features/world/courseText";
import { designWorld } from "@/features/world/design";
import { chapterStates } from "@/features/learning/path";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Skeleton } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { conceptGlyph } from "@/components/space/ConceptBits";
import { WorldExplorer, type ExplorerChapter } from "@/components/world/WorldExplorer";
import type { StationShape } from "@/three/world";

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

async function WorldBody({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  const id = decodeURIComponent(courseId);
  const [data, { source }, lessons] = await Promise.all([getCourseWithProgress(id), getLearningContext(), getCourseLessons(id)]);
  if (!data || data.course.status !== "ready") notFound();
  const { course, progressByConcept } = data;
  const recommendation = await source.getRecommendation();
  const t = await getTranslations("lesson");
  const space = await getTranslations("space");
  const pageLabel = (p: { from: number; to: number }) =>
    p.from === p.to ? space("pageSingle", { page: String(p.from) }) : space("pageRange", { from: String(p.from), to: String(p.to) });

  const states = chapterStates(course.chapters, progressByConcept);
  const statusOf = (id: string) => progressByConcept.get(id)?.status ?? "not_started";
  // Suggested next: the engine's pick for this course, else the first open concept of an unlocked chapter.
  const open = course.chapters.flatMap((ch, i) => (states[i] === "locked" ? [] : ch.concepts));
  const engineId = recommendation?.courseId === course.id ? recommendation.conceptId : undefined;
  const recommendedId =
    (engineId && open.some((c) => c.id === engineId) ? engineId : undefined) ?? open.find((c) => statusOf(c.id) !== "mastered")?.id;

  // The course's own world, designed from its grounded content (subject, districts, objects, links).
  const design = designWorld(courseText(course.chapters, lessons));
  const chapters: ExplorerChapter[] = course.chapters.map((ch, i) => ({
    id: ch.id,
    index: ch.index,
    title: ch.title,
    district: design.districts[ch.id]?.id ?? "neutral",
    districtEvidence: design.districts[ch.id]?.evidence ?? null,
    state: states[i],
    mastered: ch.concepts.filter((c) => statusOf(c.id) === "mastered").length,
    stations: ch.concepts.map((concept) => ({
      id: concept.id,
      title: concept.title,
      summary: concept.summary,
      type: concept.type,
      shape: conceptGlyph[concept.type].kind as StationShape,
      status: statusOf(concept.id),
      masteryPercent: progressByConcept.get(concept.id)?.masteryPercent ?? 0,
      recommended: concept.id === recommendedId,
      object: design.objects[concept.id]?.id ?? concept.type,
      objectEvidence: design.objects[concept.id]?.evidence ?? null,
      pages: pageLabel(concept.sourcePages),
      href: conceptHref(course.id, concept.id),
    })),
  }));
  const total = chapters.reduce((n, c) => n + c.stations.length, 0);
  // ?station=<conceptId> (e.g. coming back from a lesson) opens the world on that station.
  const wanted = typeof query.station === "string" ? query.station : null;
  const initialStationId = wanted && chapters.some((c) => c.stations.some((s) => s.id === wanted)) ? wanted : null;

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-cream/90 backdrop-blur">
        <Container className="flex h-16 items-center gap-4">
          <Link href={routes.space.course(course.id)} className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest">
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
      <main id="main">
        <WorldExplorer
          chapters={chapters}
          world={{ theme: design.theme, evidence: design.evidence, links: design.links }}
          hasLessons={hasLessons(course.id)}
          initialStationId={initialStationId}
          label={t("world.label", { count: total, course: course.title })}
        />
      </main>
    </>
  );
}
