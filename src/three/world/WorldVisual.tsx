"use client";

import dynamic from "next/dynamic";
import { Component, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { hasWebGL, useRenderMode } from "../shared/useRenderMode";
import { WorldFallback } from "./WorldFallback";
import type { WorldChapter, WorldFocus, WorldHandlers, WorldLinkView, WorldTheme } from "./types";

// three.js + R3F load only in the browser, after the page is interactive.
const WorldScene = dynamic(() => import("./WorldScene"), { ssr: false, loading: () => null });

export type WorldView = "3d" | "map";

/**
 * Public entry point of the Learning World. Strings arrive translated; navigation and the
 * details panel are the caller's job, so this folder stays free of i18n and routing.
 *  - view "3d"  → the WebGL world (falls back to the map without WebGL or if it crashes)
 *  - view "map" → the interactive 2D map
 */
export function WorldVisual({
  chapters,
  theme,
  links,
  focus,
  view,
  onFocusChapter,
  onSelectStation,
  stationLabel,
  loadingLabel,
  panelOpen = false,
  inset,
  className,
}: WorldHandlers & {
  chapters: WorldChapter[];
  /** The course's subject world ("neutral" when its PDF doesn't say enough). */
  theme: WorldTheme;
  /** Relationships the PDF states between concepts. */
  links: WorldLinkView[];
  focus: WorldFocus;
  view: WorldView;
  stationLabel: (chapter: WorldChapter, stationIndex: number) => string;
  loadingLabel: string;
  /** A details panel covers the end side (desktop): keep the map clear of it. */
  panelOpen?: boolean;
  /** 3D only: pixels of the canvas covered by the panel (x signed: + when it sits on the right). */
  inset?: { x: number; y: number };
  className?: string;
}) {
  const mode = useRenderMode();
  const reducedMotion = usePrefersReducedMotion();
  const handlers = { onFocusChapter, onSelectStation };
  const map = (interactive: boolean) => (
    <WorldFallback
      chapters={chapters}
      theme={theme}
      focus={focus}
      {...handlers}
      stationLabel={stationLabel}
      interactive={interactive}
      className={cn(
        "absolute inset-0 grid place-items-center overflow-auto px-4 pt-36 transition-[padding] duration-500 sm:px-10 sm:pt-28 sm:pb-32",
        panelOpen ? "pb-[52vh] sm:pe-[25rem]" : "pb-28",
      )}
    />
  );

  // useRenderMode says "static" for reduced motion too; here the learner chose 3D explicitly,
  // so only missing WebGL forces the map. Reduced motion → calm 3D (no floating, no flights).
  const webgl = mode !== "pending" && (mode === "3d" || hasWebGL());
  const show3d = view === "3d" && webgl;

  return (
    <div className={className}>
      {show3d ? (
        <SceneBoundary fallback={map(true)}>
          {/* The map shows through until the scene's chunk has loaded and covers it. */}
          {map(false)}
          <p className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-sm font-semibold text-cream/70 motion-safe:animate-pulse" aria-hidden>
            {loadingLabel}
          </p>
          <WorldScene chapters={chapters} theme={theme} links={links} focus={focus} reducedMotion={reducedMotion} inset={inset} {...handlers} className="absolute inset-0" />
        </SceneBoundary>
      ) : mode === "pending" && view === "3d" ? (
        map(false)
      ) : (
        map(true)
      )}
    </div>
  );
}

/** If WebGL dies (context lost, driver crash), show the map instead of a blank box. */
class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const RM = "(prefers-reduced-motion: reduce)";
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const q = window.matchMedia(RM);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}

/** Whether this device can show the 3D world at all (for the view switch). */
export function useCanRender3d() {
  const mode = useRenderMode();
  return mode === "pending" ? null : mode === "3d" || hasWebGL();
}
