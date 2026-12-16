"use client";

import { useMemo } from "react";
import { masteryOf, progressMap, useCourseResults } from "@/features/learn/localProgress";
import { chapterStates } from "@/features/learning/path";
import { WorldExplorer, type ExplorerChapter, type ExplorerStation } from "./WorldExplorer";

/** A station before progress is known (built on the server from the backend's course). */
export type BaseStation = Omit<ExplorerStation, "status" | "masteryPercent" | "recommended"> & { hasQuiz: boolean };
export type BaseChapter = Omit<ExplorerChapter, "state" | "mastered" | "stations"> & { stations: BaseStation[] };

/**
 * The Learning World with progress from THIS browser (quiz results in localStorage, because the
 * backend doesn't track progress yet). Adds to each station its mastery, to each chapter its
 * state (locked / available / completed) and picks the suggested next station, then renders
 * the team's WorldExplorer.
 */
export function LocalProgressWorld({
  courseId,
  chapters,
  initialStationId,
  label,
}: {
  courseId: string;
  chapters: BaseChapter[];
  initialStationId: string | null;
  label: string;
}) {
  const results = useCourseResults(courseId);

  const explorerChapters = useMemo<ExplorerChapter[]>(() => {
    const progress = progressMap(courseId, results);
    const states = chapterStates(
      chapters.map((ch) => ({ concepts: ch.stations.map((s) => ({ id: s.id, hasQuiz: s.hasQuiz })) })),
      progress,
    );
    // Suggested next: the first concept not mastered yet, in a chapter that is open.
    const recommendedId = chapters
      .flatMap((ch, i) => (states[i] === "locked" ? [] : ch.stations))
      .find((s) => s.hasQuiz && masteryOf(results[s.id]).status !== "mastered")?.id;

    return chapters.map((ch, i) => {
      const stations = ch.stations.map((station) => {
        const { status, percent } = masteryOf(results[station.id]);
        return { ...station, status, masteryPercent: percent, recommended: station.id === recommendedId };
      });
      return { ...ch, state: states[i], mastered: stations.filter((s) => s.status === "mastered").length, stations };
    });
  }, [courseId, chapters, results]);

  return <WorldExplorer chapters={explorerChapters} hasLessons initialStationId={initialStationId} label={label} />;
}
