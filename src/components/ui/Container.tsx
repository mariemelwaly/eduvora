import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

/** Horizontal page rhythm: one max width and one set of gutters for the whole app. */
export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[88rem] px-5 sm:px-8 lg:px-12", className)}
      {...props}
    />
  );
}
