import { getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { Logo } from "@/components/layout/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { GeoGlyph } from "@/components/ui/GeoGlyph";

/**
 * TEMPORARY placeholder so "Start Exploring" doesn't 404 during the demo.
 * Replace with the real dashboard in the next phase.
 */
export default async function DashboardPlaceholder() {
  const t = await getTranslations("common.placeholder");

  return (
    <main id="main" className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-xl bg-paper p-10 shadow-soft sm:p-14">
        <GeoGlyph kind="torus" color="butter" className="absolute -end-10 -top-10 size-40 opacity-80" />
        <Logo />
        <Eyebrow className="mt-12">{t("eyebrow")}</Eyebrow>
        <h1 className="mt-5 text-display-lg">{t("dashboardTitle")}</h1>
        <p className="mt-5 max-w-lg text-lead text-ink-muted">{t("dashboardBody")}</p>
        <ButtonLink href={routes.home} className="mt-10" arrow>
          {t("back")}
        </ButtonLink>
      </div>
    </main>
  );
}
