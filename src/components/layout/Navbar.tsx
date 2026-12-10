import { getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { Link } from "@/i18n/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { sectionIds } from "@/components/landing/sectionIds";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { MobileMenu, type NavItem } from "./MobileMenu";

export async function Navbar() {
  const t = await getTranslations("common");

  const items: NavItem[] = [
    { href: `#${sectionIds.how}`, label: t("nav.howItWorks") },
    { href: `#${sectionIds.features}`, label: t("nav.features") },
    { href: `#${sectionIds.world}`, label: t("nav.stations") },
    { href: `#${sectionIds.adaptive}`, label: t("nav.adaptive") },
  ];
  const cta: NavItem = { href: routes.start, label: t("nav.start") };
  const login: NavItem = { href: routes.signIn, label: t("nav.login") };

  return (
    <header className="sticky top-0 z-50 border-b border-transparent bg-cream/80 backdrop-blur-md supports-[backdrop-filter]:bg-cream/70">
      <Container className="flex h-18 items-center justify-between gap-6">
        <Link href={routes.home} aria-label={t("brand.home")} className="relative z-50 rounded-lg">
          <Logo />
        </Link>

        <nav aria-label={t("nav.label")} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="rounded-full px-4 py-2 text-sm font-medium text-ink-muted transition-colors duration-300 hover:bg-forest/[0.06] hover:text-forest"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
          <Link
            href={login.href}
            className="rounded-full px-4 py-2.5 text-sm font-semibold transition-colors duration-300 hover:bg-forest/[0.06]"
          >
            {login.label}
          </Link>
          <ButtonLink href={cta.href} variant="primary" arrow>
            {cta.label}
          </ButtonLink>
        </div>

        <MobileMenu
          items={items}
          cta={cta}
          login={login}
          openLabel={t("nav.openMenu")}
          closeLabel={t("nav.closeMenu")}
        />
      </Container>
    </header>
  );
}
