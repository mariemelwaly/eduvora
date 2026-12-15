import { palette } from "../shared/palette";
import { stationPositions, statusColor } from "./layout";
import type { WorldStation } from "./types";

/** Static top-down twin of the world (no WebGL / reduced motion / while three.js loads). */
export function WorldFallback({ stations, className }: { stations: WorldStation[]; className?: string }) {
  const points = stationPositions(stations).map(([x, , z]) => [x, z] as const);
  const extent = Math.max(4, ...points.flatMap(([x, z]) => [Math.abs(x), Math.abs(z)])) + 1.2;
  const path = points.map(([x, z], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${z.toFixed(2)}`).join(" ");
  return (
    <svg viewBox={`${-extent} ${-extent} ${extent * 2} ${extent * 2}`} className={className} aria-hidden>
      <path d={path} fill="none" stroke={palette.forest} strokeOpacity={0.35} strokeWidth={0.06} strokeDasharray="0.25 0.18" />
      {points.map(([x, z], i) => (
        <g key={stations[i].id}>
          {stations[i].recommended && <circle cx={x} cy={z} r={0.78} fill="none" stroke={palette.butter} strokeWidth={0.12} />}
          <circle cx={x} cy={z} r={0.55} fill={statusColor[stations[i].status]} stroke={palette.forest} strokeWidth={0.06} />
        </g>
      ))}
    </svg>
  );
}
