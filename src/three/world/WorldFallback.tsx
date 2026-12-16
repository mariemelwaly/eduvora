import { palette } from "../shared/palette";
import { statusColor, worldBounds, worldLayout } from "./layout";
import type { WorldChapter, WorldFocus, WorldHandlers, WorldTheme } from "./types";

/**
 * Top-down 2D twin of the world: same layout, states and interactions, no WebGL.
 * Used without WebGL, by choice ("Map" view), with reduced motion and while three.js loads.
 * Stations are real buttons (keyboard + screen readers); the drawing behind them is decorative.
 * Labels come from the caller so this file stays free of i18n.
 */
export function WorldFallback({
  chapters,
  theme = "neutral",
  focus,
  onFocusChapter,
  onSelectStation,
  stationLabel,
  className,
  interactive = true,
}: WorldHandlers & {
  chapters: WorldChapter[];
  /** The same composition as the 3D world (city grid, network ring, cell cluster…). */
  theme?: WorldTheme;
  focus: WorldFocus;
  /** Accessible name of a station button, e.g. "Photosynthesis — Mastered". */
  stationLabel: (chapter: WorldChapter, stationIndex: number) => string;
  className?: string;
  /** false while it only stands in for the loading 3D scene. */
  interactive?: boolean;
}) {
  const layout = worldLayout(chapters, theme);
  const b = worldBounds(layout);
  const pad = 2.2;
  const minX = b.minX - pad;
  const minZ = b.minZ - pad;
  const w = b.maxX - b.minX + pad * 2;
  const h = Math.max(b.maxZ - b.minZ + pad * 2, w * 0.32);
  const pct = (x: number, z: number) => ({ left: `${((x - minX) / w) * 100}%`, top: `${((z - minZ) / h) * 100}%` });
  const hex = (cx: number, cz: number, r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${(cx + Math.cos(a) * r).toFixed(2)},${(cz + Math.sin(a) * r).toFixed(2)}`;
    }).join(" ");

  return (
    // A stand-in (under the loading 3D scene) is decoration only: inert and hidden from assistive tech.
    <div className={className} inert={!interactive} aria-hidden={!interactive || undefined}>
      {/* Fits the screen whatever the world's shape (wide path, square city grid, ring…). */}
      <div className="relative mx-auto max-w-full" style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, calc((100dvh - 15rem) * ${(w / h).toFixed(3)}))` }}>
        <svg viewBox={`${minX} ${minZ} ${w} ${h}`} className="absolute inset-0 size-full" aria-hidden>
          {layout.slice(0, -1).map((l, i) => {
            const n = layout[i + 1];
            const lit = chapters[i + 1].state !== "locked";
            return (
              <line
                key={i}
                x1={l.center[0]}
                y1={l.center[2]}
                x2={n.center[0]}
                y2={n.center[2]}
                stroke={lit ? palette.sage : palette.cream}
                strokeOpacity={lit ? 0.7 : 0.15}
                strokeWidth={0.18}
                strokeDasharray="0.35 0.25"
              />
            );
          })}
          {layout.map((l, i) => {
            const ch = chapters[i];
            const locked = ch.state === "locked";
            const share = ch.stations.length ? ch.mastered / ch.stations.length : 0;
            const ringR = l.radius * 0.88;
            const circ = 2 * Math.PI * ringR;
            const dim = focus.chapterId !== null && focus.chapterId !== ch.id;
            return (
              <g key={ch.id} opacity={dim ? 0.45 : 1}>
                {(() => {
                  // The footprint echoes the 3D world: city blocks and lab benches are rectangles,
                  // network zones / cells / planes are round, the neutral path is hexagonal.
                  const shape = {
                    fill: locked ? "#1b342d" : "#2a463d",
                    stroke: focus.chapterId === ch.id ? palette.butter : palette.cream,
                    strokeOpacity: focus.chapterId === ch.id ? 0.9 : 0.12,
                    strokeWidth: 0.08,
                  };
                  const [cx, , cz] = l.center;
                  if (theme === "business" || theme === "math")
                    return <rect x={cx - l.radius} y={cz - l.radius} width={l.radius * 2} height={l.radius * 2} rx={theme === "math" ? 0 : 0.6} {...shape} />;
                  if (theme === "physics") return <rect x={cx - l.radius} y={cz - 1.3} width={l.radius * 2} height={2.6} rx={0.3} {...shape} />;
                  if (theme === "neutral") return <polygon points={hex(cx, cz, l.radius)} {...shape} />;
                  return <circle cx={cx} cy={cz} r={l.radius} {...shape} />;
                })()}
                <circle cx={l.center[0]} cy={l.center[2]} r={ringR} fill="none" stroke={palette.cream} strokeOpacity={0.12} strokeWidth={0.1} />
                {share > 0 && (
                  <circle
                    cx={l.center[0]}
                    cy={l.center[2]}
                    r={ringR}
                    fill="none"
                    stroke={ch.state === "completed" ? palette.butter : palette.sage}
                    strokeWidth={0.16}
                    strokeDasharray={`${circ * share} ${circ}`}
                    transform={`rotate(-90 ${l.center[0]} ${l.center[2]})`}
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Chapter titles + stations as real controls. */}
        {layout.map((l, i) => {
          const ch = chapters[i];
          const locked = ch.state === "locked";
          return (
            <div key={ch.id}>
              <button
                type="button"
                tabIndex={interactive ? 0 : -1}
                onClick={() => onFocusChapter(ch.id)}
                aria-pressed={focus.chapterId === ch.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-center text-[0.7rem] leading-tight font-bold text-cream/90 hover:text-butter sm:text-xs"
                style={{ ...pct(l.center[0], l.center[2]), maxWidth: "9rem" }}
              >
                <span className="flex items-center justify-center gap-1 text-[0.6rem] tracking-[0.14em] text-sage">
                  {locked && <LockGlyph />}
                  {String(ch.index).padStart(2, "0")}
                </span>
                <span dir="auto" className="line-clamp-2">
                  {ch.title}
                </span>
              </button>
              {ch.stations.map((s, k) => {
                const [sx, , sz] = l.stations[k];
                const selected = focus.stationId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    tabIndex={interactive ? 0 : -1}
                    aria-label={stationLabel(ch, k)}
                    aria-pressed={selected}
                    onClick={() => (locked ? onFocusChapter(ch.id) : onSelectStation(s.id))}
                    className="absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-transform duration-200 hover:scale-115 sm:size-8"
                    style={{
                      ...pct(l.center[0] + sx, l.center[2] + sz),
                      background: locked ? "transparent" : statusColor[s.status],
                      border: `2px ${locked ? "dashed" : "solid"} ${selected ? palette.butter : locked ? "rgba(155,184,165,0.5)" : "rgba(20,43,37,0.6)"}`,
                      boxShadow: s.recommended && !locked ? `0 0 0 4px ${palette.forest}, 0 0 0 6px ${palette.butter}` : selected ? `0 0 0 3px ${palette.butter}` : undefined,
                    }}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LockGlyph({ className = "size-3" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className}>
      <rect x="3" y="7" width="10" height="7" rx="1.6" fill="currentColor" />
      <path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
