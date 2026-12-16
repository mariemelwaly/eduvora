import { palette } from "../shared/palette";
import type { StationStatus, WorldChapter } from "./types";

export type Vec3 = [number, number, number];

export type ChapterLayout = {
  center: Vec3;
  /** Platform radius (hexagon circumradius). */
  radius: number;
  /** Station positions, relative to the platform center. */
  stations: Vec3[];
};

const GAP = 3.4;

/**
 * Chapters sit on a gently winding, slowly rising path from left to right; each chapter's
 * stations form a ring on its own hexagonal platform. Shared by the 3D scene and the 2D map
 * so both show the same world. (The scene is a physical place: it does not mirror in RTL.)
 */
export function worldLayout(chapters: WorldChapter[]): ChapterLayout[] {
  let x = 0;
  const out: ChapterLayout[] = [];
  chapters.forEach((ch, i) => {
    const n = ch.stations.length;
    const radius = Math.max(2.1, 1.25 + n * 0.32);
    if (i > 0) x += out[i - 1].radius + radius + GAP;
    const center: Vec3 = [x, i * 0.55, Math.sin(i * 1.35) * 3.2];
    const ring = n <= 1 ? 0 : radius * 0.58;
    const stations = ch.stations.map((_, k): Vec3 => {
      // Start at the front of the platform (toward the camera), go around.
      const a = Math.PI / 2 + (k / Math.max(1, n)) * Math.PI * 2;
      return [Math.cos(a) * ring, 0, Math.sin(a) * ring];
    });
    out.push({ center, radius, stations });
  });
  // Center the whole world on the origin.
  const mid = out.length ? (out[0].center[0] + out[out.length - 1].center[0]) / 2 : 0;
  const midY = out.length ? (out[0].center[1] + out[out.length - 1].center[1]) / 2 : 0;
  for (const c of out) c.center = [c.center[0] - mid, c.center[1] - midY, c.center[2]];
  return out;
}

/** Axis-aligned bounds of the world on the ground plane (x/z), with margin. */
export function worldBounds(layout: ChapterLayout[]) {
  const xs = layout.flatMap((c) => [c.center[0] - c.radius, c.center[0] + c.radius]);
  const zs = layout.flatMap((c) => [c.center[2] - c.radius, c.center[2] + c.radius]);
  return {
    minX: Math.min(0, ...xs),
    maxX: Math.max(0, ...xs),
    minZ: Math.min(0, ...zs),
    maxZ: Math.max(0, ...zs),
  };
}

export const statusColor: Record<StationStatus, string> = {
  not_started: palette.cream,
  in_progress: palette.butter,
  mastered: palette.sage,
  needs_review: palette.coral,
};
