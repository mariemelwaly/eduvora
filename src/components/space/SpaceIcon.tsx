import { cn } from "@/lib/cn";

export type SpaceIconName = "overview" | "courses" | "upload" | "progress" | "settings" | "leave";

/** Calm 1.6px line icons for app navigation (the landing's filled glyphs are too loud here). */
export function SpaceIcon({ name, className }: { name: SpaceIconName; className?: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("size-5 shrink-0", className)}>
      {name === "overview" && (
        <g {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="3.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="3.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
        </g>
      )}
      {name === "courses" && (
        <g {...common}>
          <path d="M5 4.5h10.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3Z" />
          <path d="M5 16.5a3 3 0 0 1 3-3h10.5M9 8h6" />
        </g>
      )}
      {name === "upload" && (
        <g {...common}>
          <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" />
          <path d="M4.5 14.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
        </g>
      )}
      {name === "progress" && (
        <g {...common}>
          <path d="M4.5 19.5h15" />
          <rect x="5.5" y="12" width="3" height="5" rx="1" />
          <rect x="10.5" y="8" width="3" height="9" rx="1" />
          <rect x="15.5" y="4.5" width="3" height="12.5" rx="1" />
        </g>
      )}
      {name === "settings" && (
        <g {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" />
        </g>
      )}
      {name === "leave" && (
        <g {...common} className="rtl:-scale-x-100 rtl:[transform-origin:center]">
          <path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7" />
          <path d="M11 12h9M17 8.5l3.5 3.5-3.5 3.5" />
        </g>
      )}
    </svg>
  );
}
