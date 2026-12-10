import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Small label above a heading. The dot color carries the accent of the section. */
export function Eyebrow({
  children,
  dot = "coral",
  className,
}: {
  children: ReactNode;
  dot?: "coral" | "butter" | "sage";
  className?: string;
}) {
  const dots = { coral: "bg-coral", butter: "bg-butter", sage: "bg-sage" };
  return (
    <p
      className={cn(
        "flex w-fit items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] sm:text-[0.8rem]",
        className,
      )}
    >
      <span aria-hidden className={cn("size-2 rounded-full", dots[dot])} />
      {children}
    </p>
  );
}
