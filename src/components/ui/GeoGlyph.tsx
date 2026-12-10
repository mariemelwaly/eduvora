import { cn } from "@/lib/cn";

export type GlyphKind = "ring" | "cube" | "sphere" | "triangle" | "torus" | "stack" | "diamond";
export type GlyphColor = "forest" | "cream" | "butter" | "sage" | "coral";

const fills: Record<GlyphColor, string> = {
  forest: "var(--color-forest)",
  cream: "var(--color-cream)",
  butter: "var(--color-butter)",
  sage: "var(--color-sage)",
  coral: "var(--color-coral)",
};

/**
 * Flat 2D echo of the 3D vocabulary (sphere, torus, cube, cone…).
 * Used as icons so the whole product speaks one geometric language. Always decorative.
 */
export function GeoGlyph({
  kind,
  color = "forest",
  className,
}: {
  kind: GlyphKind;
  color?: GlyphColor;
  className?: string;
}) {
  const c = fills[color];
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={cn(!/(^|\s)size-/.test(className ?? "") && "size-10", "shrink-0", className)}>
      {kind === "ring" && (
        <path d="M8 34V20a12 12 0 0 1 24 0v14" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" />
      )}
      {kind === "cube" && (
        <g>
          <path d="M20 5 34 12.5v15L20 35 6 27.5v-15Z" fill={c} />
          <path d="M20 20 34 12.5M20 20 6 12.5M20 20v15" stroke="rgb(20 43 37 / 0.28)" strokeWidth="1.5" fill="none" />
        </g>
      )}
      {kind === "sphere" && (
        <g>
          <circle cx="20" cy="20" r="14" fill={c} />
          <ellipse cx="15" cy="14" rx="5" ry="3.5" fill="white" opacity="0.35" />
        </g>
      )}
      {kind === "triangle" && <path d="M20 6 35 33H5Z" fill={c} strokeLinejoin="round" />}
      {kind === "torus" && <circle cx="20" cy="20" r="11" fill="none" stroke={c} strokeWidth="7" />}
      {kind === "diamond" && <path d="M20 4 34 20 20 36 6 20Z" fill={c} />}
      {kind === "stack" && (
        <g fill={c}>
          <rect x="7" y="22" width="26" height="6" rx="2" opacity="0.45" />
          <rect x="7" y="14" width="26" height="6" rx="2" opacity="0.7" />
          <rect x="7" y="6" width="26" height="6" rx="2" />
        </g>
      )}
    </svg>
  );
}
