import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLearningContext } from "@/features/context";
import { getCourseWithProgress } from "@/features/courses/queries";
import { FocusSkeleton, FocusTopBar } from "@/components/learn/FocusParts";
import { LearningWorldView } from "@/components/learn/LearningWorldView";
import { SampleLabel } from "@/components/space/ConceptBits";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";

type Props = PageProps<"/[locale]/space/courses/[courseId]/world">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseId } = await params;
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  const space = await getTranslations("space.meta");
  const t = await getTranslations("learn.world");
  return { title: space("title", { page: data ? `${t("meta")} · ${data.course.title}` : t("meta") }) };
}

export default function WorldPage({ params }: Props) {
  return (
    <Suspense fallback={<FocusSkeleton />}>
      <WorldBody params={params} />
    </Suspense>
  );
}

/** Reads the course from the data source on every request, so a refresh reloads it from the backend. */
async function WorldBody({ params }: Pick<Props, "params">) {
  const { courseId } = await params;
  const [data, { isDemo }] = await Promise.all([getCourseWithProgress(decodeURIComponent(courseId)), getLearningContext()]);
  if (!data) notFound();
  const { course } = data;
  const t = await getTranslations("learn.world");

  return (
    <>
      <FocusTopBar
        backHref={routes.space.course(course.id)}
        backLabel={t("back")}
        title={course.title}
        aside={<SampleLabel show={isDemo} />}
      />
      <main id="main" className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:px-12">
        <div className="grid gap-3">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h1 className="text-display-md">{course.title}</h1>
          <p className="max-w-2xl text-ink-muted">{t("intro")}</p>
        </div>

        {course.status === "ready" ? (
          <LearningWorldView
            courseId={course.id}
            courseTitle={course.title}
            chapters={course.chapters.map((chapter) => ({
              id: chapter.id,
              index: chapter.index,
              title: chapter.title,
              concepts: chapter.concepts.map((c) => ({ id: c.id, title: c.title, quizCount: c.quiz.length })),
            }))}
          />
        ) : (
          <div className="grid gap-4 rounded-lg border border-line bg-paper p-6">
            <p>{t("notReady")}</p>
            <ButtonLink href={routes.space.course(course.id)} variant="outline" className="w-fit">
              {t("notReadyCta")}
            </ButtonLink>
          </div>
        )}
      </main>
    </>
  );
}
