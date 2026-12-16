import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLearningContext } from "@/features/context";
import { getCourseWithProgress } from "@/features/courses/queries";
import { FocusSkeleton, FocusTopBar } from "@/components/learn/FocusParts";
import { Quiz } from "@/components/learn/Quiz";
import { ConceptTypeTag, PageRef, SampleLabel } from "@/components/space/ConceptBits";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InfoIcon, Notice } from "@/components/ui/Notice";
import type { Course, ID } from "@/types/domain";

type Props = PageProps<"/[locale]/space/courses/[courseId]/learn/[conceptId]">;

/** The concept, its chapter, and its neighbours in reading order (for previous / next). */
function locate(course: Course, conceptId: ID) {
  const flat = course.chapters.flatMap((chapter) => chapter.concepts.map((concept) => ({ chapter, concept })));
  const position = flat.findIndex((x) => x.concept.id === conceptId);
  if (position === -1) return null;
  return { ...flat[position], position, total: flat.length, previous: flat[position - 1], next: flat[position + 1] };
}

async function load(params: Props["params"]) {
  const { courseId, conceptId } = await params;
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  const found = data && data.course.status === "ready" ? locate(data.course, decodeURIComponent(conceptId)) : null;
  return data && found ? { course: data.course, ...found } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await load(params);
  const space = await getTranslations("space.meta");
  const t = await getTranslations("learn.lesson");
  return { title: space("title", { page: lesson ? `${lesson.concept.title} · ${lesson.course.title}` : t("meta") }) };
}

export default function LessonPage({ params }: Props) {
  return (
    <Suspense fallback={<FocusSkeleton />}>
      <LessonBody params={params} />
    </Suspense>
  );
}

async function LessonBody({ params }: Pick<Props, "params">) {
  const [lesson, { isDemo }] = await Promise.all([load(params), getLearningContext()]);
  if (!lesson) notFound();
  const { course, chapter, concept, position, total, previous, next } = lesson;
  const t = await getTranslations("learn.lesson");
  const quiz = await getTranslations("learn.quiz");

  return (
    <>
      <FocusTopBar
        backHref={routes.space.world(course.id)}
        backLabel={t("backToWorld")}
        title={course.title}
        aside={<SampleLabel show={isDemo} />}
      />
      <main id="main" className="mx-auto grid max-w-3xl gap-8 px-5 py-10 sm:px-8">
        <header className="grid gap-3">
          <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
            {t("chapter", { index: String(chapter.index), title: chapter.title })}
          </p>
          <h1 className="text-display-md">{concept.title}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span>{t("position", { index: String(position + 1), total: String(total) })}</span>
            <ConceptTypeTag type={concept.type} />
            <PageRef pages={concept.sourcePages} />
          </div>
        </header>

        <Card aria-labelledby="key-idea" className="grid gap-3">
          <h2 id="key-idea" className="font-display text-lg font-bold">
            {t("summaryTitle")}
          </h2>
          <p className="text-lg leading-relaxed">{concept.summary}</p>
        </Card>

        <Card aria-labelledby="quiz-title" className="grid gap-5">
          <h2 id="quiz-title" className="font-display text-lg font-bold">
            {quiz("title")}
          </h2>
          {concept.quiz.length > 0 ? (
            // key: start fresh when navigating to another concept
            <Quiz key={concept.id} courseId={course.id} conceptId={concept.id} questions={concept.quiz} />
          ) : (
            <Notice tone="info" icon={<InfoIcon />}>
              {t("noQuiz")}
            </Notice>
          )}
        </Card>

        <nav aria-label={t("position", { index: String(position + 1), total: String(total) })} className="flex flex-wrap justify-between gap-3">
          {previous ? (
            <ButtonLink href={routes.space.lesson(course.id, previous.concept.id)} variant="ghost">
              {t("previous")}
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink href={routes.space.lesson(course.id, next.concept.id)} arrow>
              {t("next")}
            </ButtonLink>
          ) : (
            <ButtonLink href={routes.space.world(course.id)} arrow>
              {t("finish")}
            </ButtonLink>
          )}
        </nav>
      </main>
    </>
  );
}
