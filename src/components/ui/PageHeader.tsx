import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Title block for personal-space pages. Calmer than landing headings:
 * display-md at most, generous but not dramatic spacing.
 */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-6", className)}>
      <div className="grid max-w-2xl gap-2">
        {eyebrow}
        <h1 className="text-display-md">{title}</h1>
        {subtitle && <p className="text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
