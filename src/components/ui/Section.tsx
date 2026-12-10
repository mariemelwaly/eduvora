import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";
import { Container } from "./Container";

type Tone = "cream" | "paper" | "forest";

const tones: Record<Tone, string> = {
  cream: "bg-cream text-forest",
  paper: "bg-paper text-forest",
  forest: "on-dark bg-forest text-cream",
};

type SectionProps = ComponentPropsWithoutRef<"section"> & {
  tone?: Tone;
  /** Render the section as a rounded panel inset from the page edges (editorial "sheet"). */
  inset?: boolean;
  containerClassName?: string;
};

/** Vertical page rhythm. Every landing section is a Section, so spacing stays consistent. */
export function Section({
  tone = "cream",
  inset = false,
  className,
  containerClassName,
  children,
  ...props
}: SectionProps) {
  const body = (
    <Container className={cn("py-24 sm:py-28 lg:py-36", containerClassName)}>{children}</Container>
  );

  if (inset) {
    return (
      <section className={cn("px-2 sm:px-3", className)} {...props}>
        <div className={cn("rounded-xl", tones[tone])}>{body}</div>
      </section>
    );
  }

  return (
    <section className={cn(tones[tone], className)} {...props}>
      {body}
    </section>
  );
}
