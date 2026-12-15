import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLearningContext } from "@/features/context";
import { getCourseWithProgress } from "@/features/courses/queries";
import { conceptHref } from "@/features/learning/links";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Skeleton } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { MasteryPill, conceptGlyph } from "@/components/space/ConceptBits";
import { WorldExplorer } from "@/components/world/WorldExplorer";
import type { WorldStation } from "@/three/world";

type Props = PageProps<"/[locale]/space/courses/[courseId]/world">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseId } = await params;
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  const space = await getTranslations("space.meta");
  const t = await getTranslations("lesson.world");
  return { title: space("title", { page: data ? `${t("meta")} · ${data.course.title}` : t("meta") }) };
}

export default function WorldPage({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-14 h-[60vh] w-full max-w-5xl rounded-lg" />}>
      <WorldBody params={params} />
    </Suspense>
  );
}

async function WorldBody({ params }: Pick<Props, "params">) {
  const { courseId } = await params;
  const [data, { source }] = await Promise.all([getCourseWithProgress(decodeURIComponent(courseId)), getLearningContext()]);
  if (!data || data.course.status !== "ready") notFound();
  const { course, progressByConcept } = data;
  const recommendation = await source.getRecommendation();
  const t = await getTranslations("lesson");

  const concepts = course.chapters.flatMap((ch, c) => ch.concepts.map((concept) => ({ concept, chapter: c })));
  const firstOpen = concepts.find(({ concept }) => progressByConcept.get(concept.id)?.status !== "mastered")?.concept.id;
  const recommendedId = recommendation?.courseId === course.id ? recommendation.conceptId : firstOpen;

  const stations: WorldStation[] = concepts.map(({ concept, chapter }) => ({
    id: concept.id,
    title: concept.title,
    chapter,
    shape: conceptGlyph[concept.type].kind as WorldStation["shape"],
    status: progressByConcept.get(concept.id)?.status ?? "not_started",
    recommended: concept.id === recommendedId,
  }));
  const hrefs = Object.fromEntries(concepts.map(({ concept }) => [concept.id, conceptHref(course.id, concept.id)]));

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-cream/90 backdrop-blur">
        <Container className="flex h-16 items-center gap-4">
          <Link href={routes.space.course(course.id)} className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest">
            <ArrowIcon direction="back" />
            {t("back")}
          </Link>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{course.title}</p>
        </Container>
      </header>
      <main id="main" className="py-10">
        <Container>
          <div className="mx-auto grid max-w-5xl gap-6">
            <div className="grid gap-2">
              <h1 className="text-display-md">{t("world.title")}</h1>
              <p className="max-w-2xl text-ink-muted">{t("world.intro")}</p>
              <p className="text-sm text-ink-muted">{t("world.hint")}</p>
            </div>
            <WorldExplorer stations={stations} hrefs={hrefs} label={t("world.label", { count: stations.length, course: course.title })} />
            <section aria-labelledby="stations-title" className="grid gap-3">
              <h2 id="stations-title" className="font-display text-lg font-bold">
                {t("world.stationsTitle")}
              </h2>
              <ol className="grid gap-2 sm:grid-cols-2">
                {stations.map((s) => (
                  <li key={s.id}>
                    <Link href={hrefs[s.id]} className="flex items-center justify-between gap-3 rounded-md border border-line bg-paper p-3 transition-colors hover:border-forest/40">
                      <span className="min-w-0 truncate font-medium">{s.title}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {s.recommended && <span className="text-xs font-semibold text-coral-deep">{t("world.recommended")}</span>}
                        <MasteryPill status={s.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </Container>
      </main>
    </>
  );
}
