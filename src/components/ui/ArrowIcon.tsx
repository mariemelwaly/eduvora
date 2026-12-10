import { cn } from "@/lib/cn";

/** Arrow that points "forward" (or "back") in the reading direction: mirrors automatically in RTL. */
export function ArrowIcon({ className, direction = "forward" }: { className?: string; direction?: "forward" | "back" }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="none"
      className={cn(
        "size-[1.1em] shrink-0",
        direction === "forward" ? "rtl:-scale-x-100" : "-scale-x-100 rtl:scale-x-100",
        className,
      )}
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
