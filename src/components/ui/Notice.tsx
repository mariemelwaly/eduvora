import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const tones = {
  info: "border-sage/60 bg-sage-wash",
  warning: "border-butter bg-butter-wash",
  error: "border-coral/70 bg-coral-wash",
} as const;

/** Inline message box. Use `role="status"` / `"alert"` via props when it appears dynamically. */
export function Notice({
  tone = "info",
  title,
  children,
  icon,
  className,
  role,
}: {
  tone?: keyof typeof tones;
  title?: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div role={role} className={cn("flex gap-3 rounded-md border p-4", tones[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="grid gap-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-forest/80">{children}</div>}
      </div>
    </div>
  );
}

/** Circled "i" used for informational notices. */
export function InfoIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={cn("size-5", className)}>
      <circle cx="10" cy="10" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 9v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="6.3" r="1.1" fill="currentColor" />
    </svg>
  );
}
