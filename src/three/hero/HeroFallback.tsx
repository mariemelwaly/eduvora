import { palette } from "../shared/palette";

/**
 * Static 2D version of the hero scene. Shown during server render, while the 3D bundle loads,
 * on devices without WebGL, and when the user prefers reduced motion.
 * Keep its composition close to HeroScene so the swap is seamless.
 */
export function HeroFallback({ className }: { className?: string }) {
  const lines = [0.82, 0.74, 0.86, 0.58];
  return (
    <svg aria-hidden viewBox="0 0 400 480" preserveAspectRatio="xMidYMid meet" className={className}>
      {/* Connections */}
      <g stroke={palette.sage} strokeWidth="2" strokeDasharray="7 5" fill="none" opacity="0.85">
        <path d="M150 318 L262 152" />
        <path d="M150 318 L96 122" />
        <path d="M150 318 L52 232" />
        <path d="M262 152 L204 64" />
        <path d="M262 152 L318 270" />
      </g>

      {/* Page stack */}
      <g transform="translate(70 270) skewX(-14) rotate(-8)">
        {[3, 2, 1].map((i) => (
          <rect key={i} x={i * 7} y={i * 7} width="170" height="150" rx="6" fill={palette.cream} opacity={1 - i * 0.18} />
        ))}
        <rect width="170" height="150" rx="6" fill={palette.cream} />
        <rect x="16" y="18" width="88" height="10" rx="3" fill={palette.forest} />
        {lines.map((w, i) => (
          <rect key={i} x="16" y={42 + i * 14} width={138 * w} height="5" rx="2.5" fill={palette.sage} />
        ))}
        <rect x="16" y="102" width="80" height="11" rx="3" fill={palette.butter} />
        <rect x="16" y="124" width="120" height="5" rx="2.5" fill={palette.sage} />
      </g>
      <circle cx="150" cy="318" r="6" fill={palette.butter} />

      {/* Concepts */}
      <circle cx="262" cy="152" r="40" fill={palette.butter} />
      <ellipse cx="250" cy="138" rx="13" ry="9" fill="white" opacity="0.35" />
      <circle cx="96" cy="122" r="27" fill="none" stroke={palette.coral} strokeWidth="18" />
      <rect x="290" y="242" width="56" height="56" rx="12" fill={palette.sage} transform="rotate(18 318 270)" />
      <path d="M204 40 L222 64 L204 88 L186 64 Z" fill={palette.cream} />
      <circle cx="52" cy="232" r="12" fill={palette.coral} />
    </svg>
  );
}
