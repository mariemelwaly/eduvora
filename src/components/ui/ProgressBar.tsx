import { cn } from "@/lib/cn";

/** Accessible progress bar (0–100). Pass a translated `label` for assistive tech. */
export function ProgressBar({
  value,
  label,
  tone = "forest",
  size = "md",
  surface = "light",
  className,
}: {
  value: number;
  label: string;
  tone?: "forest" | "sage" | "butter" | "coral";
  size?: "sm" | "md";
  /** "dark" on forest surfaces (lighter track). */
  surface?: "light" | "dark";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const fills = { forest: "bg-forest", sage: "bg-sage", butter: "bg-butter", coral: "bg-coral" };
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={cn("overflow-hidden rounded-full", surface === "dark" ? "bg-cream/12" : "bg-forest/[0.08]", size === "sm" ? "h-1.5" : "h-2.5", className)}
    >
      <div
        style={{ width: `${clamped}%` }}
        className={cn("h-full origin-left animate-grow rounded-full rtl:origin-right", fills[tone])}
      />
    </div>
  );
}
