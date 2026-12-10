import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { Container } from "@/components/ui/Container";
import { sectionIds } from "@/components/landing/sectionIds";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

export async function Footer() {
  const t = await getTranslations("common");

  const links = [
    { href: `#${sectionIds.how}`, label: t("nav.howItWorks") },
    { href: `#${sectionIds.features}`, label: t("nav.features") },
    { href: `#${sectionIds.world}`, label: t("nav.stations") },
    { href: `#${sectionIds.adaptive}`, label: t("nav.adaptive") },
  ];

  return (
    <footer className="px-2 pb-2 sm:px-3 sm:pb-3">
      <div className="on-dark overflow-hidden rounded-xl bg-forest text-cream">
        <Container className="grid gap-14 pt-20 pb-10 lg:grid-cols-12 lg:pt-24">
          <div className="grid content-start gap-5 lg:col-span-5">
            <Logo tone="light" />
            <p className="font-display text-display-md font-bold text-butter">{t("brand.tagline")}</p>
            <p className="max-w-md text-cream/75">{t("footer.description")}</p>
          </div>

          <nav aria-label={t("footer.product")} className="lg:col-span-3 lg:col-start-7">
            <h2 className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sage">
              {t("footer.product")}
            </h2>
            <ul className="grid gap-2.5">
              {links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-cream/85 transition-colors duration-300 hover:text-butter"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h2 className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sage">
              {t("footer.languages")}
            </h2>
            <LanguageSwitcher tone="dark" />
          </div>
        </Container>

        {/* Oversized wordmark: purely decorative, the brand name is already in the logo. */}
        <Container aria-hidden className="select-none" dir="ltr">
          <p className="-mb-[0.18em] text-center font-[family-name:var(--font-space-grotesk)] text-[clamp(4rem,19vw,19rem)] leading-none font-bold tracking-[-0.06em] text-cream/[0.07]">
            {brand.name}
          </p>
        </Container>

        <div className="border-t border-line-dark">
          <Container className="flex flex-col gap-2 py-6 text-sm text-cream/65 sm:flex-row sm:items-center sm:justify-between">
            <p>{t("footer.rights", { year: brand.year, brand: brand.name })}</p>
            <p>{t("footer.madeBy", { team: brand.team, event: brand.event })}</p>
          </Container>
        </div>
      </div>
    </footer>
  );
}
