import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLessonView } from "@/features/learning/queries";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Card, Skeleton } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ConceptTypeTag, MasteryPill, PageRef, conceptGlyph, masteryBar } from "@/components/space/ConceptBits";
import { LessonQuiz } from "@/components/lesson/LessonQuiz";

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
  const { course, chapter, concept, lesson, progress, previous, next, position } = view;
  const t = await getTranslations("lesson");
  const space = await getTranslations("space");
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
          <p className="shrink-0 text-xs font-semibold text-ink-muted">
            {t("position", { index: String(position.index), total: String(position.total) })}
          </p>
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
          <div className="grid gap-4">
            <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">{chapter.title}</p>
            <div className="flex items-start gap-4">
              <GeoGlyph kind={glyph.kind} color={glyph.color} className="size-12 shrink-0" />
              <h1 className="text-display-md">{concept.title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
              <ConceptTypeTag type={concept.type} />
              <span>
                {t("activity")}: <span className="font-medium text-forest">{space(`activityKinds.${lesson.activityKind}`)}</span>
              </span>
              <span>
                {t("source")}: <PageRef pages={concept.sourcePages} />
              </span>
              {progress && <MasteryPill status={progress.status} />}
            </div>
            {progress && (
              <ProgressBar value={progress.masteryPercent} label={t("masteryLabel")} tone={masteryBar[progress.status]} size="sm" className="max-w-xs" />
            )}
          </div>

          <Card aria-labelledby="explanation-title" className="grid gap-4">
            <h2 id="explanation-title" className="font-display text-lg font-bold">
              {t("explanationTitle")}
            </h2>
            <p className="leading-relaxed">{lesson.explanation}</p>
            {lesson.keyPoints.length > 0 && (
              <>
                <h3 className="pt-2 font-semibold">{t("keyPointsTitle")}</h3>
                <ul className="grid gap-2">
                  {lesson.keyPoints.map((point, i) => (
                    <li key={i} className="flex gap-3 text-sm">
                      <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-sage" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card aria-labelledby="quiz-title" className="grid gap-5">
            <div className="grid gap-1">
              <h2 id="quiz-title" className="font-display text-lg font-bold">
                {t("quizTitle")}
              </h2>
              <p className="text-sm text-ink-muted">{t("quizIntro")}</p>
            </div>
            <LessonQuiz
              key={concept.id}
              courseId={course.id}
              conceptId={concept.id}
              questions={lesson.quiz}
              nextHref={next ? routes.space.learn(course.id, next.id) : null}
              courseHref={courseHref}
            />
          </Card>

          <nav aria-label={t("position", { index: String(position.index), total: String(position.total) })} className="flex flex-wrap justify-between gap-3">
            {previous ? (
              <Link href={routes.space.learn(course.id, previous.id)} className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-forest">
                <ArrowIcon direction="back" />
                <span>
                  {t("previous")}: <span className="font-semibold">{previous.title}</span>
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={routes.space.learn(course.id, next.id)} className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-forest">
                <span>
                  {t("next")}: <span className="font-semibold">{next.title}</span>
                </span>
                <ArrowIcon />
              </Link>
            )}
          </nav>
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
