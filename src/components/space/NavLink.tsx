import { Suspense, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { ActiveNavLink } from "./ActiveNavLink";

type Props = {
  href: string;
  children: ReactNode;
  className?: string;
  activeClassName: string;
  inactiveClassName?: string;
};

/**
 * Navigation link with an active state (aria-current="page").
 * The pathname is URL data, so under Cache Components it must be read inside <Suspense>:
 * the static shell contains the same link without the active state, then the active version
 * streams in. The link works either way.
 */
export function NavLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={props.href} className={cn(props.className, props.inactiveClassName)}>
          {props.children}
        </Link>
      }
    >
      <ActiveNavLink {...props} />
    </Suspense>
  );
}
