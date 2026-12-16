import { brand } from "@/config/brand";
import { cn } from "@/lib/cn";

/**
 * EDUVORA mark: a sphere breaking out of its frame — "learning beyond boundaries".
 * The wordmark is always Latin and always LTR, in every locale.
 */
export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const frame = tone === "dark" ? "var(--color-forest)" : "var(--color-cream)";
  return (
    <span dir="ltr" className={cn("inline-flex items-center gap-2.5", className)}>
      <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
        <rect x="2" y="7" width="23" height="23" rx="7" fill={frame} />
        <circle cx="22.5" cy="9.5" r="7.5" fill="var(--color-butter)" />
        <circle cx="10" cy="22" r="3" fill="var(--color-coral)" />
      </svg>
      <span className="font-[family-name:var(--font-space-grotesk)] text-[1.35rem] font-bold tracking-[-0.04em]">
        {brand.name}
      </span>
    </span>
  );
}
