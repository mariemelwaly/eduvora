import { stations as stationVocabulary } from "@/components/landing/preview/stations";
import type { GlyphKind } from "@/components/ui/GeoGlyph";
import type { PaletteColor } from "../shared/palette";

/*
 * Shared layout maths for the 3D scene and its 2D fallback, so both show the same composition.
 * Stations sit on a gentle zig-zag path along X; concepts float side by side above each station
 * (facing the camera, so none hides another).
 */

export const STATION_GAP = 3.6;
export const ZIGZAG = 0.8;

export function stationPosition(index: number, count: number): [number, number, number] {
  const x = (index - (count - 1) / 2) * STATION_GAP;
  const z = index % 2 === 0 ? ZIGZAG : -ZIGZAG;
  return [x, 0, z];
}

/** Concepts in one or two rows across the platform. */
export function conceptOffset(index: number, count: number): [number, number, number] {
  const perRow = count <= 3 ? count : Math.ceil(count / 2);
  const row = Math.floor(index / perRow);
  const inRow = row === 0 ? Math.min(perRow, count) : count - perRow;
  const col = index - row * perRow;
  const spacing = inRow <= 2 ? 0.9 : 0.75;
  const x = (col - (inRow - 1) / 2) * spacing;
  return [x, 0.85 + row * 0.75, row === 0 ? 0.35 : -0.35];
}

/** Each chapter reuses the five-station glyph vocabulary (discovery → mastery), in journey order. */
export function stationStyle(index: number): { glyph: GlyphKind; color: PaletteColor } {
  const s = stationVocabulary[index % stationVocabulary.length];
  return { glyph: s.glyph, color: s.color };
}
