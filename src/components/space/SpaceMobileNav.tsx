import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { brand, routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/layout/Logo";
import { Skeleton } from "@/components/ui/Card";
import { NavLink } from "./NavLink";
import { primaryNav, uploadNav } from "./navItems";
import { AccountArea } from "./SessionParts";
import { SpaceIcon } from "./SpaceIcon";

/** Mobile top bar (< lg): logo + account menu (Settings and Leave demo live there). */
export async function SpaceTopBar() {
  const t = await getTranslations("space.nav");
  return (
    <div className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-cream/85 px-5 backdrop-blur-md sm:px-8 lg:hidden">
      <Link href={routes.space.overview} aria-label={`${brand.name} – ${t("overview")}`} className="rounded-lg">
        <Logo />
      </Link>
      <Suspense fallback={<Skeleton className="size-11 rounded-full" />}>
        <AccountArea placement="down" />
      </Suspense>
    </div>
  );
}

const tab =
  "flex flex-1 flex-col items-center justify-center gap-1 rounded-md py-2 text-[0.7rem] font-semibold transition-colors";

/**
 * Mobile bottom tab bar (< lg): Overview · Courses · ＋Upload · Progress.
 * Four thumb-reachable targets; Upload is raised in the middle as the main action.
 */
export async function SpaceTabBar() {
  const t = await getTranslations("space.nav");
  const [overview, courses, progress] = primaryNav;

  const item = (nav: typeof overview) => (
    <NavLink
      href={nav.href}
      className={tab}
      activeClassName="text-forest"
      inactiveClassName="text-ink-muted hover:text-forest"
    >
      <SpaceIcon name={nav.icon} />
      <span className="max-w-full truncate">{t(nav.key)}</span>
    </NavLink>
  );

  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto flex max-w-md items-end gap-1">
        {item(overview)}
        {item(courses)}
        <NavLink
          href={uploadNav.href}
          className="flex flex-1 flex-col items-center gap-1 text-[0.7rem] font-semibold"
          activeClassName="text-forest"
          inactiveClassName="text-forest"
        >
          <span className="-mt-6 grid size-13 place-items-center rounded-full bg-butter shadow-lift ring-4 ring-paper">
            <SpaceIcon name="upload" className="size-6" />
          </span>
          <span className="max-w-full truncate">{t("upload")}</span>
        </NavLink>
        {item(progress)}
      </div>
    </nav>
  );
}
