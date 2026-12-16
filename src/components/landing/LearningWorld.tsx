import { getTranslations } from "next-intl/server";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { LearningPreview } from "./preview/LearningPreview";
import { sectionIds } from "./sectionIds";

export async function LearningWorld() {
  const t = await getTranslations("landing.preview");

  return (
    <Section id={sectionIds.world} aria-labelledby="world-title">
      <SectionHeading
        id="world-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        intro={t("intro")}
        dot="sage"
        layout="split"
      />
      <div className="mt-14 lg:mt-20">
        <LearningPreview />
      </div>
    </Section>
  );
}
