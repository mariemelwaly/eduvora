import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Skeleton } from "@/components/ui/Card";

/** Slim focus-mode top bar: a back link and the course title. */
export function FocusTopBar({ backHref, backLabel, title, aside }: { backHref: string; backLabel: string; title: string; aside?: ReactNode }) {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-8 lg:px-12">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest"
        >
          <ArrowIcon direction="back" />
          {backLabel}
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          <p className="truncate text-sm font-semibold">{title}</p>
          {aside}
        </div>
      </div>
    </header>
  );
}

export function FocusSkeleton() {
  return (
    <div>
      <div className="h-12 border-b border-line bg-paper" />
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:px-8 lg:px-12">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-10 w-2/3 max-w-lg" />
        <Skeleton className="aspect-[16/8] w-full rounded-xl" />
      </div>
    </div>
  );
}
