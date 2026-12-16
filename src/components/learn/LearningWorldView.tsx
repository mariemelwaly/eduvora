"use client";

import { useTranslations } from "next-intl";
import { routes } from "@/config/brand";
import { useCourseResults } from "@/features/learn/localProgress";
import { Link, useRouter } from "@/i18n/navigation";
import { WorldVisual, type WorldStation } from "@/three/world";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { cn } from "@/lib/cn";

export type WorldChapter = {
  id: string;
  index: number;
  title: string;
  concepts: Array<{ id: string; title: string; quizCount: number }>;
};

/**
 * The Learning World page body: the 3D map (or its 2D twin) plus the full lesson list,
 * which is the keyboard and screen-reader path. Completion comes from this browser's quiz results.
 */
export function LearningWorldView({
  courseId,
  courseTitle,
  chapters,
}: {
  courseId: string;
  courseTitle: string;
  chapters: WorldChapter[];
}) {
  const t = useTranslations("learn.world");
  const router = useRouter();
  const results = useCourseResults(courseId);

  const total = chapters.reduce((sum, c) => sum + c.concepts.length, 0);
  const done = chapters.reduce((sum, c) => sum + c.concepts.filter((x) => results[x.id]?.passed).length, 0);

  const stations: WorldStation[] = chapters.map((chapter) => ({
    id: chapter.id,
    caption: t("chapter", { index: String(chapter.index) }),
    label: chapter.title,
    concepts: chapter.concepts.map((c) => ({ id: c.id, label: c.title, done: Boolean(results[c.id]?.passed) })),
  }));

  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-gradient-to-b from-paper to-sage-wash sm:aspect-[16/8]">
          <WorldVisual
            label={t("sceneLabel", { course: courseTitle, chapters: String(chapters.length), concepts: String(total) })}
            stations={stations}
            onSelect={(conceptId) => router.push(routes.space.lesson(courseId, conceptId))}
            className="absolute inset-0"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
          <p>{t("hint")}</p>
          <p className="font-semibold text-forest">{t("progress", { done: String(done), total: String(total) })}</p>
        </div>
      </section>

      <section aria-labelledby="lessons-title" className="grid gap-5">
        <h2 id="lessons-title" className="font-display text-xl font-bold">
          {t("listTitle")}
        </h2>
        <ol className="grid gap-5 md:grid-cols-2">
          {chapters.map((chapter) => (
            <li key={chapter.id} className="rounded-lg border border-line bg-paper">
              <div className="border-b border-line p-5">
                <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
                  {t("chapter", { index: String(chapter.index) })}
                </p>
                <h3 className="font-display text-lg font-bold">{chapter.title}</h3>
              </div>
              <ul className="divide-y divide-line">
                {chapter.concepts.map((concept) => {
                  const passed = Boolean(results[concept.id]?.passed);
                  return (
                    <li key={concept.id}>
                      <Link
                        href={routes.space.lesson(courseId, concept.id)}
                        className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-forest/[0.04]"
                      >
                        <GeoGlyph kind="sphere" color={passed ? "butter" : "sage"} className="size-5 shrink-0" />
                        <span className="flex-1 font-semibold">{concept.title}</span>
                        {passed && (
                          <span className={cn("rounded-full bg-butter px-2.5 py-0.5 text-xs font-semibold text-forest")}>
                            {t("completed")}
                          </span>
                        )}
                        <ArrowIcon />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
