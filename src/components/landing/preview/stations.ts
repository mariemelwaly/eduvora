import type { GlyphColor, GlyphKind } from "@/components/ui/GeoGlyph";

/**
 * The five learning stations, in journey order.
 * Shared vocabulary: the 3D Learning World (src/three) should use the same ids.
 */
export const stations = [
  { id: "discovery", glyph: "ring", color: "butter" },
  { id: "visual", glyph: "cube", color: "sage" },
  { id: "experiment", glyph: "sphere", color: "coral" },
  { id: "challenge", glyph: "triangle", color: "forest" },
  { id: "mastery", glyph: "torus", color: "butter" },
] as const satisfies ReadonlyArray<{ id: string; glyph: GlyphKind; color: GlyphColor }>;

export type StationId = (typeof stations)[number]["id"];
