import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Calm surface for the personal space: paper on cream, hairline border, soft radius. */
export function Card({
  className,
  padded = true,
  tone = "default",
  ...props
}: ComponentPropsWithoutRef<"section"> & {
  /** false when the content manages its own padding (e.g. divided lists). */
  padded?: boolean;
  tone?: "default" | "coral";
}) {
  return (
    <section
      className={cn(
        "rounded-lg border bg-paper",
        tone === "coral" ? "border-coral/50" : "border-line",
        padded && "p-6 sm:p-7",
        className,
      )}
      {...props}
    />
  );
}

/** Card heading row: title + optional trailing link/action. */
export function CardHeader({ title, action, id }: { title: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 id={id} className="font-display text-lg font-bold">
        {title}
      </h2>
      {action}
    </div>
  );
}

/** Pulsing placeholder used in Suspense fallbacks. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-forest/[0.06]", className)} />;
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
  headingLevel = "h2",
}: {
  headingLevel?: "h1" | "h2";
  icon?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const Heading = headingLevel;
  return (
    <div className={cn("grid justify-items-center gap-3 rounded-lg border border-dashed border-forest/20 px-6 py-14 text-center", className)}>
      {icon}
      <Heading className="font-display text-xl font-bold">{title}</Heading>
      {body && <p className="max-w-md text-ink-muted">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
