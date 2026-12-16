import { palette } from "../shared/palette";
import { conceptOffset, stationPosition, stationStyle } from "./layout";
import type { WorldStation } from "./types";

/**
 * Static 2D twin of the Learning World (no WebGL, reduced motion, or while three.js loads).
 * Same composition as WorldScene seen from above. Decorative: the page lists every lesson as links.
 */
export function WorldFallback({ stations, className }: { stations: WorldStation[]; className?: string }) {
  const count = Math.max(stations.length, 1);
  const width = count * 3.4 + 1;
  const scale = 40;
  const toX = (x: number) => (x + width / 2) * scale;
  const toY = (z: number) => (z + 2.6) * scale;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width * scale} ${5.2 * scale}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
    >
      {stations.length > 1 && (
        <polyline
          points={stations.map((_, i) => stationPosition(i, count)).map(([x, , z]) => `${toX(x)},${toY(z)}`).join(" ")}
          fill="none"
          stroke={palette.sage}
          strokeWidth={4}
          strokeDasharray="10 7"
        />
      )}
      {stations.map((station, i) => {
        const [x, , z] = stationPosition(i, count);
        const style = stationStyle(i);
        return (
          <g key={station.id}>
            <circle cx={toX(x)} cy={toY(z)} r={1.6 * scale} fill={palette.cream} stroke={palette[style.color]} strokeWidth={6} />
            {station.concepts.map((concept, j) => {
              const [dx, , dz] = conceptOffset(j, station.concepts.length);
              return (
                <circle
                  key={concept.id}
                  cx={toX(x + dx)}
                  cy={toY(z + dz)}
                  r={0.26 * scale}
                  fill={concept.done ? palette.butter : palette[style.color]}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
