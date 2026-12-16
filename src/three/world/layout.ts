import { palette } from "../shared/palette";
import type { StationStatus, WorldChapter, WorldTheme } from "./types";

export type Vec3 = [number, number, number];

export type ChapterLayout = {
  center: Vec3;
  /** Footprint radius (camera framing, labels, hit area). */
  radius: number;
  /** Station positions, relative to the chapter center. */
  stations: Vec3[];
};

/*
 * SPATIAL COMPOSITION, one per subject world. Shared by the 3D scene and the 2D map so both
 * show the same world. (A world is a physical place: it does not mirror in RTL.)
 *   neutral  winding path of hexagonal platforms
 *   business city blocks on a street grid
 *   network  zones on a ring around a backbone core, devices in rack rows
 *   life     organic cluster of cells at different depths, organelles floating inside
 *   math     lattice of floating planes, concepts as the vertices of a polygon
 *   physics  lab benches along one long room
 */
export function worldLayout(chapters: WorldChapter[], theme: WorldTheme = "neutral"): ChapterLayout[] {
  const layout =
    theme === "business" ? cityLayout(chapters)
    : theme === "network" ? ringLayout(chapters)
    : theme === "life" ? organicLayout(chapters)
    : theme === "math" ? latticeLayout(chapters)
    : theme === "physics" ? benchLayout(chapters)
    : pathLayout(chapters);
  // Rounded: Math.sin/cos differ in the last digit between server and browser (hydration mismatch).
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const rv = (v: Vec3): Vec3 => [r(v[0]), r(v[1]), r(v[2])];
  return layout.map((l) => ({ center: rv(l.center), radius: r(l.radius), stations: l.stations.map(rv) }));
}

function centered(out: ChapterLayout[]) {
  if (!out.length) return out;
  const xs = out.map((c) => c.center[0]);
  const zs = out.map((c) => c.center[2]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const mz = (Math.min(...zs) + Math.max(...zs)) / 2;
  for (const c of out) c.center = [c.center[0] - mx, c.center[1], c.center[2] - mz];
  return out;
}

const GAP = 3.4;
function pathLayout(chapters: WorldChapter[]): ChapterLayout[] {
  let x = 0;
  const out: ChapterLayout[] = [];
  chapters.forEach((ch, i) => {
    const n = ch.stations.length;
    const radius = Math.max(2.1, 1.25 + n * 0.32);
    if (i > 0) x += out[i - 1].radius + radius + GAP;
    const ring = n <= 1 ? 0 : radius * 0.58;
    const stations = ch.stations.map((_, k): Vec3 => {
      const a = Math.PI / 2 + (k / Math.max(1, n)) * Math.PI * 2;
      return [Math.cos(a) * ring, 0, Math.sin(a) * ring];
    });
    out.push({ center: [x, i * 0.55, Math.sin(i * 1.35) * 3.2], radius, stations });
  });
  const mid = out.length ? (out[0].center[0] + out[out.length - 1].center[0]) / 2 : 0;
  const midY = out.length ? (out[0].center[1] + out[out.length - 1].center[1]) / 2 : 0;
  for (const c of out) c.center = [c.center[0] - mid, c.center[1] - midY, c.center[2]];
  return out;
}

/** City: blocks on a grid; lots in rows inside each block. */
function cityLayout(chapters: WorldChapter[]): ChapterLayout[] {
  const cols = Math.ceil(Math.sqrt(chapters.length));
  const block = Math.max(9, ...chapters.map((c) => 5 + Math.ceil(Math.sqrt(c.stations.length)) * 3));
  const pitch = block + 5; // block + street
  return centered(
    chapters.map((ch, i) => {
      const per = Math.ceil(Math.sqrt(ch.stations.length));
      const lot = (block - 3) / Math.max(1, per);
      const stations = ch.stations.map((_, k): Vec3 => [(k % per - (per - 1) / 2) * lot, 0.25, (Math.floor(k / per) - (Math.ceil(ch.stations.length / per) - 1) / 2) * lot + 0.8]);
      return { center: [(i % cols) * pitch, 0, Math.floor(i / cols) * pitch], radius: block / 2, stations };
    }),
  );
}

/** Network: zones on a ring around the core; devices in a row (a rack row) facing the core. */
function ringLayout(chapters: WorldChapter[]): ChapterLayout[] {
  const n = chapters.length;
  const R = Math.max(7.5, n * 3.3);
  return chapters.map((ch, i) => {
    const a = Math.PI / 2 + (i / n) * Math.PI * 2;
    const m = ch.stations.length;
    const tx = -Math.sin(a);
    const tz = Math.cos(a);
    const stations = ch.stations.map((_, k): Vec3 => {
      const t = (k - (m - 1) / 2) * 2.6;
      return [tx * t + Math.cos(a) * 1.2, 0, tz * t + Math.sin(a) * 1.2];
    });
    return { center: [Math.cos(a) * R, 0, Math.sin(a) * R], radius: Math.max(3.4, m * 1.45), stations };
  });
}

/** Life: cells along a golden-angle spiral at different depths; organelles float inside. */
function organicLayout(chapters: WorldChapter[]): ChapterLayout[] {
  return centered(
    chapters.map((ch, i) => {
      const m = ch.stations.length;
      const radius = Math.max(3, 1.9 + m * 0.55);
      const a = i * 2.39996;
      const r = 6.5 * Math.sqrt(i + 0.35);
      const stations = ch.stations.map((_, k): Vec3 => {
        const b = (k / Math.max(1, m)) * Math.PI * 2 + i;
        return [Math.cos(b) * radius * 0.5, Math.sin(k * 2.1 + i) * 0.6, Math.sin(b) * radius * 0.5];
      });
      return { center: [Math.cos(a) * r, 1.6 + Math.sin(i * 1.7) * 1.4, Math.sin(a) * r], radius, stations };
    }),
  );
}

/** Math: floating planes on a zig-zag lattice; concepts at the vertices of a regular polygon. */
function latticeLayout(chapters: WorldChapter[]): ChapterLayout[] {
  return centered(
    chapters.map((ch, i) => {
      const m = ch.stations.length;
      const radius = Math.max(2.6, 1.4 + m * 0.5);
      const stations = ch.stations.map((_, k): Vec3 => {
        const b = Math.PI / 2 + (k / Math.max(1, m)) * Math.PI * 2;
        return m === 1 ? [0, 0.6, 0] : [Math.cos(b) * radius * 0.62, 0.6, Math.sin(b) * radius * 0.62];
      });
      return { center: [i * 10, (i % 2) * 2.6, i % 2 ? -3.5 : 3.5], radius, stations };
    }),
  );
}

/** Physics: benches along one room; apparatus in a row on each bench. */
function benchLayout(chapters: WorldChapter[]): ChapterLayout[] {
  let x = 0;
  const out: ChapterLayout[] = [];
  chapters.forEach((ch, i) => {
    const m = ch.stations.length;
    const half = Math.max(2.6, m * 1.2);
    if (i > 0) x += out[i - 1].radius + half + 3.5;
    const stations = ch.stations.map((_, k): Vec3 => [(k - (m - 1) / 2) * 2.3, 1.05, 0]);
    out.push({ center: [x, 0, (i % 2) * -2], radius: half, stations });
  });
  return centered(out);
}

/** Axis-aligned bounds of the world on the ground plane (x/z), with margin. */
export function worldBounds(layout: ChapterLayout[]) {
  const xs = layout.flatMap((c) => [c.center[0] - c.radius, c.center[0] + c.radius]);
  const zs = layout.flatMap((c) => [c.center[2] - c.radius, c.center[2] + c.radius]);
  return { minX: Math.min(0, ...xs), maxX: Math.max(0, ...xs), minZ: Math.min(0, ...zs), maxZ: Math.max(0, ...zs) };
}

export const statusColor: Record<StationStatus, string> = {
  not_started: palette.cream,
  in_progress: palette.butter,
  mastered: palette.sage,
  needs_review: palette.coral,
};
