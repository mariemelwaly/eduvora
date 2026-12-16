"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { buttonClasses } from "@/components/ui/Button";
import { GeoGlyph, type GlyphColor } from "@/components/ui/GeoGlyph";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import { cn } from "@/lib/cn";
import {
  LockGlyph,
  WorldVisual,
  useCanRender3d,
  type WorldChapter,
  type WorldFocus,
  type WorldStation,
  type WorldTheme,
  type WorldView,
} from "@/three/world";
import type { ConceptType } from "@/types/domain";

export type ExplorerStation = WorldStation & {
  /** The PDF word that made the concept look like its object (null: chosen by its concept type). */
  objectEvidence: string | null;
  summary: string;
  type: ConceptType;
  masteryPercent: number;
  /** Already formatted, e.g. "p. 12". */
  pages: string;
  href: string;
};
export type ExplorerChapter = Omit<WorldChapter, "stations"> & {
  /** The PDF word that chose the chapter's environment. */
  districtEvidence: string | null;
  stations: ExplorerStation[];
};

/** The course's subject world, as designed from its PDF (features/world/design). */
export type ExplorerWorld = {
  theme: WorldTheme;
  /** Words of the PDF the theme was built from. */
  evidence: string[];
  links: Array<{ from: string; to: string; evidence: string }>;
};

const tone: Record<WorldStation["status"], PillTone> = {
  not_started: "neutral",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};
const glyphColor: Record<WorldStation["status"], GlyphColor> = {
  not_started: "cream",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};

/**
 * The Learning World screen: the 3D scene (or 2D map) plus its HUD — course progress,
 * chapter navigator, view switch and a details panel with the real lesson links.
 * Everything you can do by clicking in 3D, you can also do here with a keyboard.
 */
export function WorldExplorer({
  chapters,
  world,
  hasLessons,
  initialStationId = null,
  label,
}: {
  chapters: ExplorerChapter[];
  world: ExplorerWorld;
  /** false for sample courses: stations lead to the course page instead of a lesson. */
  hasLessons: boolean;
  /** Open the world on this station (e.g. when coming back from its lesson). */
  initialStationId?: string | null;
  label: string;
}) {
  const t = useTranslations("lesson.world");
  const space = useTranslations("space");
  const can3d = useCanRender3d();
  const [view, setView] = useState<WorldView | null>(null);
  const [focus, setFocus] = useState<WorldFocus>(() => ({
    chapterId: initialStationId ? (chapters.find((c) => c.stations.some((s) => s.id === initialStationId))?.id ?? null) : null,
    stationId: initialStationId,
  }));

  // Default view: 3D when the device can and the learner accepts motion; else the map.
  const effectiveView: WorldView =
    view ?? (can3d && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "3d" : "map");

  const stationIndex = useMemo(() => {
    const m = new Map<string, { chapter: ExplorerChapter; station: ExplorerStation; k: number }>();
    for (const chapter of chapters) chapter.stations.forEach((station, k) => m.set(station.id, { chapter, station, k }));
    return m;
  }, [chapters]);

  const focusChapter = useCallback((chapterId: string | null) => setFocus({ chapterId, stationId: null }), []);
  const selectStation = useCallback(
    (stationId: string) => {
      const hit = stationIndex.get(stationId);
      if (hit) setFocus({ chapterId: hit.chapter.id, stationId });
    },
    [stationIndex],
  );

  // Escape steps back out: station → chapter → whole world.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setFocus((f) => (f.stationId ? { ...f, stationId: null } : { chapterId: null, stationId: null }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Measure the details panel so the 3D view can keep its subject out from under it.
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [inset, setInset] = useState({ x: 0, y: 0 });
  const panelOpen = focus.chapterId !== null;
  useLayoutEffect(() => {
    const el = panel.current;
    const box = root.current;
    if (!panelOpen || !el || !box) {
      setInset({ x: 0, y: 0 });
      return;
    }
    const measure = () => {
      const r = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const bottomSheet = r.width > b.width * 0.7;
      if (bottomSheet) setInset({ x: 0, y: b.bottom - r.top });
      else setInset({ x: r.left > b.left + b.width / 2 ? b.right - r.left : -(r.right - b.left), y: 0 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(box);
    return () => ro.disconnect();
    // The panel element is re-created (keyed) when the selection changes: observe the new one.
  }, [panelOpen, focus.chapterId, focus.stationId]);

  const ci = chapters.findIndex((c) => c.id === focus.chapterId);
  const chapter = ci >= 0 ? chapters[ci] : null;
  const selected = focus.stationId ? (stationIndex.get(focus.stationId) ?? null) : null;
  const total = chapters.reduce((n, c) => n + c.stations.length, 0);
  const mastered = chapters.reduce((n, c) => n + c.mastered, 0);
  const suggested = [...stationIndex.values()].find((s) => s.station.recommended && s.chapter.state !== "locked");

  const stationLabel = (ch: WorldChapter, k: number) => {
    const s = ch.stations[k];
    const state = ch.state === "locked" ? t("locked") : space(`mastery.${s.status}`);
    return `${s.title}: ${state}${s.recommended ? ` · ${t("recommended")}` : ""}`;
  };

  return (
    <div ref={root} className="on-dark relative isolate h-[calc(100dvh-4rem)] min-h-[36rem] overflow-hidden bg-forest text-cream">
      <div role="region" aria-label={label} className="absolute inset-0">
        <WorldVisual
          chapters={chapters}
          theme={world.theme}
          links={world.links}
          focus={focus}
          view={effectiveView}
          onFocusChapter={focusChapter}
          onSelectStation={selectStation}
          stationLabel={stationLabel}
          loadingLabel={t("loading")}
          panelOpen={panelOpen}
          inset={inset}
          className="absolute inset-0"
        />
      </div>

      {/* ---------- Top HUD: course progress · suggested · view switch ---------- */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 flex-wrap items-start justify-between gap-3 p-3 sm:flex sm:p-5",
          panelOpen ? "hidden" : "flex",
        )}
      >
        <div className="pointer-events-auto grid w-full max-w-xs gap-2 rounded-md border border-line-dark bg-forest/85 p-3.5 backdrop-blur-sm sm:w-72">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xs font-semibold tracking-[0.12em] text-sage uppercase">{t("courseProgress")}</p>
            <p className="text-sm font-bold tabular-nums">
              {mastered}/{total}
            </p>
          </div>
          <ProgressBar value={total ? (mastered / total) * 100 : 0} label={t("courseProgress")} tone="sage" size="sm" surface="dark" />
          {suggested && (
            <button
              type="button"
              onClick={() => selectStation(suggested.station.id)}
              className="mt-1 flex items-center gap-2 rounded-sm text-start text-sm font-semibold text-butter hover:underline"
            >
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-butter motion-safe:animate-pulse" />
              <span className="min-w-0 truncate">
                {t("recommended")}: <span dir="auto">{suggested.station.title}</span>
              </span>
            </button>
          )}
          <WorldIdentity world={world} />
        </div>

        {can3d && (
          <div role="group" aria-label={t("viewLabel")} className="pointer-events-auto flex rounded-full border border-line-dark bg-forest/85 p-1 backdrop-blur-sm">
            {(["3d", "map"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={effectiveView === v}
                onClick={() => setView(v)}
                className={cn(
                  "h-9 rounded-full px-4 text-sm font-semibold transition-colors",
                  effectiveView === v ? "bg-cream text-forest" : "text-cream/75 hover:text-cream",
                )}
              >
                {t(v === "3d" ? "view3d" : "viewMap")}
              </button>
            ))}
          </div>
        )}
      </div>
      {can3d === false && (
        <p className="absolute inset-x-0 top-[8.5rem] mx-auto w-fit max-w-[90%] rounded-full bg-cream/10 px-4 py-1.5 text-center text-xs text-cream/80 sm:top-5">
          {t("noWebgl")}
        </p>
      )}

      {/* ---------- Details panel (end side on desktop, bottom sheet on mobile) ---------- */}
      {chapter && (
        <aside
          ref={panel}
          aria-label={selected ? selected.station.title : chapter.title}
          className="absolute inset-x-3 bottom-[4.75rem] max-h-[46%] overflow-y-auto rounded-lg border border-line-dark bg-forest/95 p-5 shadow-lift backdrop-blur motion-safe:animate-rise sm:inset-x-auto sm:end-5 sm:top-[5.5rem] sm:bottom-auto sm:max-h-[calc(100%-11rem)] sm:w-[22rem]"
          key={selected?.station.id ?? chapter.id}
        >
          {selected ? (
            <StationPanel
              station={selected.station}
              chapter={selected.chapter}
              previousChapter={chapters[chapters.indexOf(selected.chapter) - 1] ?? null}
              hasLessons={hasLessons}
              theme={world.theme}
              related={world.links
                .filter((l) => l.from === selected.station.id || l.to === selected.station.id)
                .map((l) => ({ station: stationIndex.get(l.from === selected.station.id ? l.to : l.from)?.station, evidence: l.evidence }))
                .filter((r): r is { station: ExplorerStation; evidence: string } => Boolean(r.station))}
              onSelect={selectStation}
              onBack={() => focusChapter(chapter.id)}
              onGoToChapter={focusChapter}
              onStep={(d) => {
                const list = selected.chapter.stations;
                const next = list[(selected.k + d + list.length) % list.length];
                selectStation(next.id);
              }}
            />
          ) : (
            <ChapterPanel
              chapter={chapter}
              theme={world.theme}
              previousChapter={chapters[ci - 1] ?? null}
              onSelect={selectStation}
              onGoToChapter={focusChapter}
            />
          )}
        </aside>
      )}

      {/* ---------- Chapter navigator ---------- */}
      <nav aria-label={t("chaptersNav")} className="absolute inset-x-0 bottom-0 p-3 sm:p-5">
        <div className="mx-auto flex max-w-4xl items-center gap-2 rounded-full border border-line-dark bg-forest/90 p-1.5 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => focusChapter(ci <= 0 ? null : chapters[ci - 1].id)}
            disabled={ci === -1}
            aria-label={t("previousChapter")}
            className="grid size-10 shrink-0 place-items-center rounded-full text-cream transition-colors hover:bg-cream/10 disabled:opacity-30"
          >
            <ArrowIcon direction="back" />
          </button>
          <ol className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
            <li className="shrink-0">
              <button
                type="button"
                aria-pressed={ci === -1}
                onClick={() => focusChapter(null)}
                className={cn(
                  "h-10 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors",
                  ci === -1 ? "bg-butter text-forest" : "text-cream/80 hover:bg-cream/10",
                )}
              >
                {t("overview")}
              </button>
            </li>
            {chapters.map((c, i) => (
              <li key={c.id} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={ci === i}
                  onClick={() => focusChapter(c.id)}
                  title={c.title}
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors",
                    ci === i ? "bg-cream text-forest" : c.state === "locked" ? "text-cream/45 hover:bg-cream/10" : "text-cream/85 hover:bg-cream/10",
                  )}
                >
                  <ChapterDot state={c.state} active={ci === i} />
                  <span className="sr-only">{t(`chapterState.${c.state}`)} · </span>
                  {t("chapterShort", { index: String(c.index) })}
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => focusChapter(chapters[Math.min(chapters.length - 1, ci + 1)].id)}
            disabled={ci === chapters.length - 1}
            aria-label={t("nextChapter")}
            className="grid size-10 shrink-0 place-items-center rounded-full text-cream transition-colors hover:bg-cream/10 disabled:opacity-30"
          >
            <ArrowIcon />
          </button>
        </div>
      </nav>
    </div>
  );
}

function ChapterDot({ state, active }: { state: WorldChapter["state"]; active: boolean }) {
  if (state === "locked") return <LockGlyph className="size-3.5" />;
  if (state === "completed")
    return (
      <svg aria-hidden viewBox="0 0 16 16" className={cn("size-4", active ? "text-forest" : "text-butter")}>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="m4.8 8.3 2.1 2 4.2-4.4" fill="none" stroke={active ? "#f5f1e7" : "#142b25"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  return <span aria-hidden className={cn("size-2.5 rounded-full", active ? "bg-forest" : "bg-sage")} />;
}

/* ------------------------------------------------------------------ panels */

function LockedNotice({ previous, onGoToChapter }: { previous: ExplorerChapter | null; onGoToChapter: (id: string) => void }) {
  const t = useTranslations("lesson.world");
  return (
    <div className="grid gap-3 rounded-md border border-dashed border-sage/40 p-4">
      <p className="flex items-start gap-2 text-sm text-cream/85">
        <LockGlyph className="mt-0.5 size-4 shrink-0 text-sage" />
        {previous ? t("lockedHint", { index: String(previous.index) }) : t("lockedHintFirst")}
      </p>
      {previous && (
        <button type="button" onClick={() => onGoToChapter(previous.id)} className={buttonClasses({ variant: "accent", className: "w-fit" })}>
          {t("goToChapter", { index: String(previous.index) })}
        </button>
      )}
    </div>
  );
}

function ChapterPanel({
  chapter,
  theme,
  previousChapter,
  onSelect,
  onGoToChapter,
}: {
  chapter: ExplorerChapter;
  theme: WorldTheme;
  previousChapter: ExplorerChapter | null;
  onSelect: (id: string) => void;
  onGoToChapter: (id: string | null) => void;
}) {
  const t = useTranslations("lesson.world");
  const space = useTranslations("space");
  const locked = chapter.state === "locked";
  const total = chapter.stations.length;
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-sage uppercase">
          {t("chapterShort", { index: String(chapter.index) })}
          <span aria-hidden>·</span>
          {t(`chapterState.${chapter.state}`)}
        </p>
        <h2 dir="auto" className="font-display text-xl leading-tight font-bold">
          {chapter.title}
        </h2>
        {theme !== "neutral" && (
          <p className="text-sm text-cream/70">
            {t(`districts.${chapter.district}` as "districts.market")}
            {chapter.districtEvidence && <> · {t("becauseWord", { word: chapter.districtEvidence })}</>}
          </p>
        )}
      </div>
      {!locked && (
        <div className="grid gap-1.5">
          <p className="text-sm text-cream/75">{t("progress", { mastered: String(chapter.mastered), total: String(total) })}</p>
          <ProgressBar value={total ? (chapter.mastered / total) * 100 : 0} label={t("progress", { mastered: String(chapter.mastered), total: String(total) })} tone={chapter.state === "completed" ? "butter" : "sage"} size="sm" surface="dark" />
        </div>
      )}
      {locked && <LockedNotice previous={previousChapter} onGoToChapter={onGoToChapter} />}
      <ul className="grid gap-1.5">
        {chapter.stations.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSelect(s.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-md border p-2.5 text-start transition-colors",
                s.recommended && !locked ? "border-butter/60 bg-butter/10" : "border-line-dark hover:border-cream/30 hover:bg-cream/5",
              )}
            >
              {locked ? (
                <LockGlyph className="size-5 shrink-0 text-sage/60" />
              ) : (
                <GeoGlyph kind={s.shape} color={glyphColor[s.status]} className="size-6" />
              )}
              <span dir="auto" className={cn("min-w-0 flex-1 truncate text-sm font-medium", locked && "text-cream/55")}>
                {s.title}
              </span>
              {!locked && <span className="shrink-0 text-xs text-cream/65">{space(`mastery.${s.status}`)}</span>}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onGoToChapter(null)} className="w-fit text-sm font-semibold text-cream/70 hover:text-cream">
        {t("backToOverview")}
      </button>
    </div>
  );
}

function StationPanel({
  station,
  chapter,
  previousChapter,
  hasLessons,
  theme,
  related,
  onSelect,
  onBack,
  onGoToChapter,
  onStep,
}: {
  station: ExplorerStation;
  chapter: ExplorerChapter;
  previousChapter: ExplorerChapter | null;
  hasLessons: boolean;
  theme: WorldTheme;
  /** Concepts the PDF links to this one, with the sentence that links them. */
  related: Array<{ station: ExplorerStation; evidence: string }>;
  onSelect: (id: string) => void;
  onBack: () => void;
  onGoToChapter: (id: string) => void;
  onStep: (delta: 1 | -1) => void;
}) {
  const t = useTranslations("lesson.world");
  const space = useTranslations("space");
  const locked = chapter.state === "locked";
  const cta = !hasLessons
    ? t("openInCourse")
    : station.status === "mastered"
      ? t("reviewLesson")
      : station.status === "not_started"
        ? t("startLesson")
        : t("continueLesson");

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-cream/70 hover:text-cream">
          <ArrowIcon direction="back" className="size-4" />
          {t("chapterShort", { index: String(chapter.index) })}
        </button>
        {chapter.stations.length > 1 && (
          <div className="flex gap-1">
            <button type="button" onClick={() => onStep(-1)} aria-label={t("previousStation")} className="grid size-8 place-items-center rounded-full hover:bg-cream/10">
              <ArrowIcon direction="back" className="size-4" />
            </button>
            <button type="button" onClick={() => onStep(1)} aria-label={t("nextStation")} className="grid size-8 place-items-center rounded-full hover:bg-cream/10">
              <ArrowIcon className="size-4" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-cream/[0.07]">
          {locked ? <LockGlyph className="size-5 text-sage" /> : <GeoGlyph kind={station.shape} color={glyphColor[station.status]} className="size-8" />}
        </span>
        <div className="grid min-w-0 gap-1">
          <p className="text-xs font-semibold text-sage">{space(`conceptTypes.${station.type}`)}</p>
          <h2 dir="auto" className="font-display text-xl leading-tight font-bold">
            {station.title}
          </h2>
        </div>
      </div>

      {locked ? (
        <LockedNotice previous={previousChapter} onGoToChapter={onGoToChapter} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={tone[station.status]} surface="dark">
            {space(`mastery.${station.status}`)}
          </StatusPill>
          {station.status !== "not_started" && (
            <span className="text-sm text-cream/75 tabular-nums">{space("percent", { value: String(station.masteryPercent) })}</span>
          )}
          {station.recommended && <StatusPill tone="butter">{t("recommended")}</StatusPill>}
        </div>
      )}

      {station.summary && (
        <p dir="auto" className="line-clamp-5 text-sm leading-relaxed text-cream/85">
          {station.summary}
        </p>
      )}
      <p className="text-xs text-cream/60">
        {t("sourceRef")}: <bdi>{station.pages}</bdi>
      </p>
      {theme !== "neutral" && (
        <p className="rounded-md bg-cream/[0.06] px-3 py-2 text-xs text-cream/75">
          {t("shownAs", { object: t(`objects.${station.object}` as "objects.stall") })}{" "}
          {station.objectEvidence ? t("becauseWord", { word: station.objectEvidence }) : t("byType")}
        </p>
      )}
      {related.length > 0 && (
        <div className="grid gap-1.5">
          <p className="text-xs font-semibold tracking-[0.12em] text-sage uppercase">{t("linkedTitle")}</p>
          <ul className="grid gap-1">
            {related.map((r) => (
              <li key={r.station.id}>
                <button type="button" onClick={() => onSelect(r.station.id)} title={r.evidence} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-cream/10">
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-sage" />
                  <span dir="auto" className="min-w-0 truncate">
                    {r.station.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!locked && (
        <Link href={station.href} className={buttonClasses({ variant: "accent", className: "w-full" })}>
          <span>{cta}</span>
          <ArrowIcon />
        </Link>
      )}
    </div>
  );
}

/** Which world this is, and the words of the PDF it was built from (or why it is neutral). */
function WorldIdentity({ world }: { world: ExplorerWorld }) {
  const t = useTranslations("lesson.world");
  return (
    <div className="mt-1 grid gap-1 border-t border-line-dark pt-2.5">
      <p className="text-sm font-semibold text-cream">{t(`themes.${world.theme}` as "themes.business")}</p>
      <p className="text-xs leading-relaxed text-cream/65">
        {world.theme === "neutral" ? t("neutralNote") : t("builtFrom", { words: world.evidence.slice(0, 5).map((w) => `« ${w} »`).join(" · ") })}
      </p>
    </div>
  );
}
