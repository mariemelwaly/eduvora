import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { brand, routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Logo } from "@/components/layout/Logo";
import { Skeleton } from "@/components/ui/Card";
import { NavLink } from "./NavLink";
import { primaryNav, settingsNav, uploadNav } from "./navItems";
import { AccountArea } from "./SessionParts";
import { SpaceIcon } from "./SpaceIcon";

const link =
  "flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.95rem] font-medium transition-colors duration-200";
const active = "bg-forest text-cream";
const inactive = "text-ink-muted hover:bg-forest/[0.05] hover:text-forest";

/** Desktop navigation (≥ lg). Sits on the start side: left in EN/FR, right in AR. */
export async function SpaceSidebar() {
  const t = await getTranslations("space.nav");

  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-e border-line bg-paper px-4 py-6 lg:flex">
      <Link href={routes.space.overview} className="mb-8 w-fit rounded-lg px-2" aria-label={`${brand.name} – ${t("overview")}`}>
        <Logo />
      </Link>

      <NavLink
        href={uploadNav.href}
        className="mb-6 flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-soft transition-[background-color,box-shadow] duration-300"
        activeClassName="bg-forest text-cream"
        inactiveClassName="bg-butter text-forest hover:shadow-lift"
      >
        <SpaceIcon name="upload" />
        {t("upload")}
      </NavLink>

      <nav aria-label={t("label")}>
        <ul className="grid gap-1">
          {primaryNav.map((item) => (
            <li key={item.key}>
              <NavLink href={item.href} className={link} activeClassName={active} inactiveClassName={inactive}>
                <SpaceIcon name={item.icon} />
                {t(item.key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-auto grid gap-3 border-t border-line pt-4">
        <NavLink href={settingsNav.href} className={link} activeClassName={active} inactiveClassName={inactive}>
          <SpaceIcon name="settings" />
          {t("settings")}
        </NavLink>
        <Suspense fallback={<Skeleton className="mx-1 h-11 w-[7.5rem] rounded-full" />}>
          <LanguageSwitcher className="mx-1 w-fit" />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-13 w-full" />}>
          <AccountArea placement="up" />
        </Suspense>
      </div>
    </aside>
  );
}
