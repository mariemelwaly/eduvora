import { getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { Logo } from "@/components/layout/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { ClientMessages } from "@/i18n/ClientMessages";

export default async function NotFound() {
  const t = await getTranslations("common.notFound");

  // The root layout has no client provider (each layout scopes its own messages);
  // ButtonLink renders the localized client <Link>, which needs one.
  return (
    <ClientMessages namespaces={["common"]}>
      <main id="main" className="grid min-h-dvh place-items-center px-5 py-16">
        <div className="relative isolate w-full max-w-2xl overflow-hidden rounded-xl bg-paper p-10 shadow-soft sm:p-14">
          <GeoGlyph
            kind="ring"
            color="coral"
            className="absolute -end-6 -top-6 -z-10 size-40 opacity-80"
          />
          <Logo />
          <Eyebrow className="mt-12">{t("eyebrow")}</Eyebrow>
          <h1 className="mt-5 text-display-lg">{t("title")}</h1>
          <p className="mt-5 max-w-lg text-lead text-ink-muted">{t("body")}</p>
          <ButtonLink href={routes.home} className="mt-10" arrow>
            {t("back")}
          </ButtonLink>
        </div>
      </main>
    </ClientMessages>
  );
}
