"use client";

import { useTranslations } from "next-intl";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { masteryOf, useAllCourseResults } from "@/features/learn/localProgress";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Select, TextInput } from "@/components/ui/Field";
import { GeoGlyph, type GlyphKind } from "@/components/ui/GeoGlyph";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import type { CourseStatus, CourseSummary } from "@/types/domain";

/** What the server hands the client: the summary plus its pre-formatted date. */
export type LibraryCourse = CourseSummary & { addedLabel: string };

type Sort = "recent" | "title" | "progress";

const statusTone: Record<CourseStatus, PillTone> = { ready: "sage", processing: "butter", failed: "coral" };
const cover: Array<{ kind: GlyphKind; bg: string }> = [
  { kind: "torus", bg: "bg-sage-wash" },
  { kind: "cube", bg: "bg-butter-wash" },
  { kind: "diamond", bg: "bg-coral-wash" },
  { kind: "stack", bg: "bg-sage-wash" },
];

const percentOf = (c: CourseSummary) => (c.conceptCount ? Math.round((c.masteredConceptCount / c.conceptCount) * 100) : 0);

/** Searchable, sortable grid of course cards. Filtering is client-side over the user's own list. */
export function CourseLibrary({ courses: fromServer, isDemo }: { courses: LibraryCourse[]; isDemo: boolean }) {
  const t = useTranslations("courses");
  // Real backend: it doesn't track progress yet, so "mastered" comes from this browser's quiz
  // results (same data as the Learning World and My Progress). Demo: sample numbers unchanged.
  const results = useAllCourseResults(isDemo ? [] : fromServer.map((c) => c.id));
  const courses = useMemo(
    () =>
      isDemo
        ? fromServer
        : fromServer.map((c) => ({
            ...c,
            masteredConceptCount: Math.min(
              c.conceptCount,
              Object.values(results[c.id] ?? {}).filter((r) => masteryOf(r).status === "mastered").length,
            ),
          })),
    [fromServer, isDemo, results],
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const deferred = useDeferredValue(query);
  const searchId = useId();
  const sortId = useId();

  const visible = useMemo(() => {
    const q = deferred.trim().toLocaleLowerCase();
    const list = q ? courses.filter((c) => c.title.toLocaleLowerCase().includes(q)) : [...courses];
    if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "progress") list.sort((a, b) => percentOf(b) - percentOf(a));
    else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return list;
  }, [courses, deferred, sort]);

  return (
    <div className="grid gap-6">
      <div role="search" className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-0 flex-1 basis-64 gap-1.5">
          <label htmlFor={searchId} className="text-sm font-semibold">
            {t("toolbar.search")}
          </label>
          <TextInput
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("toolbar.searchPlaceholder")}
          />
        </div>
        <div className="grid basis-48 gap-1.5">
          <label htmlFor={sortId} className="text-sm font-semibold">
            {t("toolbar.sort")}
          </label>
          <Select id={sortId} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recent">{t("toolbar.sortRecent")}</option>
            <option value="title">{t("toolbar.sortTitle")}</option>
            <option value="progress">{t("toolbar.sortProgress")}</option>
          </Select>
        </div>
      </div>

      <p aria-live="polite" className="text-sm text-ink-muted">
        {visible.length === 0 && deferred.trim()
          ? t("noResults", { query: deferred.trim() })
          : t("count", { count: visible.length })}
      </p>

      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((c) => (
          <li key={c.id}>
            <CourseCard course={c} index={courses.indexOf(c)} isDemo={isDemo} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function CourseCard({ course, index, isDemo }: { course: LibraryCourse; index: number; isDemo: boolean }) {
  const t = useTranslations("courses.card");
  const space = useTranslations("space");
  const art = cover[index % cover.length];
  const percent = percentOf(course);

  return (
    <Link
      href={routes.space.course(course.id)}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-paper transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-forest/25 hover:shadow-soft"
    >
      <div aria-hidden className={`relative grid h-28 place-items-center ${art.bg}`}>
        <GeoGlyph kind={art.kind} color={course.status === "failed" ? "coral" : "forest"} className="size-14 opacity-80" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={statusTone[course.status]}>{space(`courseStatus.${course.status}`)}</StatusPill>
          {isDemo && course.status === "ready" && (
            <StatusPill dot={false} className="border border-dashed border-forest/25 bg-transparent">
              {space("demo.sample")}
            </StatusPill>
          )}
        </div>
        <h2 className="font-display text-lg leading-snug font-bold">{course.title}</h2>

        {course.status === "ready" && (
          <>
            <p className="text-sm text-ink-muted">
              {t("chapters", { count: course.chapterCount })} · {t("concepts", { count: course.conceptCount })}
            </p>
            <div className="mt-auto grid gap-2 pt-2">
              <span className="text-xs font-medium text-ink-muted">
                {t("mastered", { mastered: String(course.masteredConceptCount), total: String(course.conceptCount) })}
              </span>
              <ProgressBar value={percent} label={course.title} tone="sage" size="sm" />
            </div>
          </>
        )}
        {course.status === "processing" && course.processing && (
          <p className="text-sm text-ink-muted">{t("currentStep", { step: space(`steps.${course.processing.step}`) })}</p>
        )}
        {course.status === "failed" && course.failure && (
          <p className="text-sm text-ink-muted">{space(`errors.${course.failure.code}`)}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
          <span>{t("added", { date: course.addedLabel })}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-forest">
            {t("open")}
            <ArrowIcon className="transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
