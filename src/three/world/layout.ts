import { palette } from "../shared/palette";
import type { WorldStation } from "./types";

export type Vec3 = [number, number, number];

/**
 * Stations follow a gentle rising spiral; a small extra gap separates chapters.
 * Shared by the 3D scene and the 2D fallback so both show the same path.
 */
export function stationPositions(stations: WorldStation[]): Vec3[] {
  let t = 0;
  return stations.map((s, i) => {
    if (i > 0) t += s.chapter !== stations[i - 1].chapter ? 1.6 : 1;
    const angle = t * 0.62;
    const radius = 3.2 + t * 0.08;
    return [Math.cos(angle) * radius, t * 0.32 - 1.5, Math.sin(angle) * radius];
  });
}

export const statusColor: Record<WorldStation["status"], string> = {
  not_started: palette.cream,
  in_progress: palette.butter,
  mastered: palette.sage,
  needs_review: palette.coral,
};
