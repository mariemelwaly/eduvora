import { cn } from "@/lib/cn";

/** Forward arrow. Mirrors automatically in right-to-left layouts. */
export function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="none"
      className={cn("size-[1.1em] shrink-0 rtl:-scale-x-100", className)}
    >
      <path
        d="M4 10h11.5M11 5l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
