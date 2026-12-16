import { getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Card";
import { GeoGlyph } from "@/components/ui/GeoGlyph";

/**
 * 404 inside the personal space (unknown course id, or a course that isn't the user's).
 * Renders within the shell so navigation stays available.
 */
export default async function SpaceNotFound() {
  const t = await getTranslations("courses.notFound");
  return (
    <EmptyState
      headingLevel="h1"
      icon={<GeoGlyph kind="ring" color="coral" className="size-12" />}
      title={t("title")}
      body={t("body")}
      action={
        <ButtonLink href={routes.space.courses} arrow>
          {t("cta")}
        </ButtonLink>
      }
    />
  );
}
