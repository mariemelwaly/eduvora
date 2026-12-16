import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PillTone = "neutral" | "sage" | "butter" | "coral" | "forest";

const tones: Record<PillTone, { pill: string; dot: string }> = {
  neutral: { pill: "bg-forest/[0.06] text-forest", dot: "bg-forest/40" },
  sage: { pill: "bg-sage-wash text-forest", dot: "bg-sage" },
  butter: { pill: "bg-butter-wash text-forest", dot: "bg-butter" },
  coral: { pill: "bg-coral-wash text-forest", dot: "bg-coral" },
  forest: { pill: "bg-forest text-cream", dot: "bg-butter" },
};

/** Small status label. The text always carries the meaning; color only reinforces it. */
export function StatusPill({
  tone = "neutral",
  children,
  dot = true,
  surface = "light",
  className,
}: {
  tone?: PillTone;
  children: ReactNode;
  dot?: boolean;
  /** "dark" on forest surfaces: the neutral pill turns light so it stays readable. */
  surface?: "light" | "dark";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        surface === "dark" && tone === "neutral" ? "bg-cream/12 text-cream" : tones[tone].pill,
        className,
      )}
    >
      {dot && <span aria-hidden className={cn("size-1.5 rounded-full", tones[tone].dot)} />}
      {children}
    </span>
  );
}
