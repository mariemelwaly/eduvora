import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Eyebrow } from "./Eyebrow";

type SectionHeadingProps = {
  eyebrow: ReactNode;
  title: ReactNode;
  intro?: ReactNode;
  dot?: "coral" | "butter" | "sage";
  /** `split` puts the intro beside the title on large screens (editorial layout). */
  layout?: "stacked" | "split";
  className?: string;
  /** Id for the heading so the section can reference it with aria-labelledby. */
  id?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  intro,
  dot,
  layout = "stacked",
  className,
  id,
}: SectionHeadingProps) {
  return (
    <header
      className={cn(
        "grid gap-6",
        layout === "split" && "lg:grid-cols-12 lg:items-end lg:gap-12",
        className,
      )}
    >
      <div className={cn("grid gap-5", layout === "split" && "lg:col-span-8")}>
        <Eyebrow dot={dot}>{eyebrow}</Eyebrow>
        <h2 id={id} className="max-w-[18ch] text-display-lg">
          {title}
        </h2>
      </div>
      {intro && (
        <p
          className={cn(
            "max-w-xl text-lead opacity-80",
            layout === "split" && "lg:col-span-4 lg:pb-2",
          )}
        >
          {intro}
        </p>
      )}
    </header>
  );
}
