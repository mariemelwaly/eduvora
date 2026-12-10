import type { ComponentProps, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { ArrowIcon } from "./ArrowIcon";

type Variant = "primary" | "accent" | "outline" | "ghost";
type Size = "md" | "lg";

const base =
  "group/button inline-flex items-center justify-center gap-2.5 rounded-full font-semibold whitespace-nowrap " +
  "transition-[background-color,color,box-shadow,transform] duration-300 ease-out-expo " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  /** Forest on light surfaces. */
  primary: "bg-forest text-cream shadow-soft hover:bg-forest-soft hover:shadow-lift",
  /** Butter: the main call-to-action, especially on dark surfaces. */
  accent: "bg-butter text-forest shadow-soft hover:shadow-lift hover:brightness-[1.03]",
  outline:
    "border border-current/25 text-current hover:border-current/60 hover:bg-current/[0.04]",
  ghost: "text-current hover:bg-current/[0.06]",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-sm",
  lg: "h-14 px-7 text-base",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className" | "children"> & {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  /** Show a forward arrow that nudges on hover. */
  arrow?: boolean;
};

/** In-page anchor (e.g. `#how-it-works`) styled as a button. */
export function ButtonAnchor({
  variant,
  size,
  className,
  children,
  ...props
}: Omit<ComponentProps<"a">, "className"> & { variant?: Variant; size?: Size; className?: string }) {
  return (
    <a className={buttonClasses({ variant, size, className })} {...props}>
      {children}
    </a>
  );
}

/** A link that looks like a button. Locale-aware: `/dashboard` becomes `/fr/dashboard` in French. */
export function ButtonLink({
  variant,
  size,
  className,
  children,
  arrow = false,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...props}>
      <span>{children}</span>
      {arrow && (
        <ArrowIcon className="transition-transform duration-300 ease-out-expo group-hover/button:translate-x-1 rtl:group-hover/button:-translate-x-1" />
      )}
    </Link>
  );
}
