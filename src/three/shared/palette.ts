/**
 * Brand colors for Three.js materials (WebGL can't read CSS variables).
 * MUST stay identical to the palette in `src/styles/tokens.css`.
 */
export const palette = {
  forest: "#142b25",
  cream: "#f5f1e7",
  butter: "#f3d65b",
  sage: "#9bb8a5",
  coral: "#d98265",
} as const;

export type PaletteColor = keyof typeof palette;
