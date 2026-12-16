import { getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { GeoGlyph } from "@/components/ui/GeoGlyph";

export async function FinalCta() {
  const t = await getTranslations("landing.cta");

  return (
    <section aria-labelledby="cta-title" className="px-2 pt-2 sm:px-3 sm:pt-3">
      <div className="relative isolate overflow-hidden rounded-xl bg-butter">
        {/* Decorative geometry, kept to the edges so the type stays dominant */}
        <GeoGlyph kind="torus" color="coral" className="absolute -end-14 -top-14 -z-10 size-64 opacity-90 sm:size-80" />
        <GeoGlyph kind="sphere" color="cream" className="absolute -bottom-20 start-[8%] -z-10 size-52 opacity-80" />
        <GeoGlyph kind="cube" color="sage" className="absolute end-[22%] -bottom-8 -z-10 hidden size-28 rotate-12 md:block" />

        <Container className="py-24 sm:py-32 lg:py-40">
          <h2 id="cta-title" className="max-w-[16ch] text-display-xl">
            {t("title")}
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <ButtonLink href={routes.start} size="lg" arrow>
              {t("button")}
            </ButtonLink>
            <p className="text-lead font-medium">{t("body")}</p>
          </div>
        </Container>
      </div>
    </section>
  );
}
