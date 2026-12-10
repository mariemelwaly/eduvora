import { cn } from "@/lib/cn";

/**
 * Visual switch (role="switch"). In Phase 2a every toggle is shown disabled in demo mode,
 * so this is a presentational server component; add a client wrapper when it becomes editable.
 */
export function Toggle({
  checked,
  disabled,
  labelledBy,
  describedBy,
}: {
  checked: boolean;
  disabled?: boolean;
  labelledBy: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-transparent transition-colors duration-300",
        checked ? "bg-forest" : "bg-forest/15",
        "disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-0.5 size-[1.375rem] rounded-full bg-cream shadow-soft transition-[inset-inline-start] duration-300 ease-out-expo",
          checked ? "start-[1.4rem]" : "start-0.5",
        )}
      />
    </button>
  );
}
