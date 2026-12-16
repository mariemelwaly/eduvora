"use client";

import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { routes } from "@/config/brand";
import { cn } from "@/lib/cn";

/** True when `href` is the current page or one of its children (Overview only matches exactly). */
export function useIsActive(href: string) {
  const pathname = usePathname();
  if (href === routes.space.overview) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Client half of NavLink: reads the pathname to set the active state + aria-current. */
export function ActiveNavLink({
  href,
  children,
  className,
  activeClassName,
  inactiveClassName,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  activeClassName: string;
  inactiveClassName?: string;
}) {
  const active = useIsActive(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(className, active ? activeClassName : inactiveClassName)}
    >
      {children}
    </Link>
  );
}
