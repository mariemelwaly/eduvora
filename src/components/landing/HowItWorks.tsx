import { getTranslations } from "next-intl/server";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { sectionIds } from "./sectionIds";

const steps: Array<{ key: "upload" | "analyze" | "explore" | "master"; glyph: GlyphKind; color: GlyphColor }> = [
  { key: "upload", glyph: "stack", color: "forest" },
  { key: "analyze", glyph: "diamond", color: "coral" },
  { key: "explore", glyph: "cube", color: "sage" },
  { key: "master", glyph: "sphere", color: "butter" },
];

export async function HowItWorks() {
  const t = await getTranslations("landing.how");

  return (
    <Section id={sectionIds.how} aria-labelledby="how-title">
      <SectionHeading
        id="how-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        intro={t("intro")}
        layout="split"
      />

      <ol className="mt-16 grid gap-4 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4 lg:gap-5">
        {steps.map((step, i) => (
          <li
            key={step.key}
            className="group relative flex flex-col rounded-lg border border-line bg-paper p-7 transition-[transform,box-shadow,border-color] duration-500 ease-out-expo hover:-translate-y-1.5 hover:border-transparent hover:shadow-lift"
          >
            <div className="flex items-start justify-between">
              <span
                aria-hidden
                className="font-display text-7xl leading-none font-bold text-transparent [-webkit-text-stroke:1.5px_var(--color-forest)] transition-colors duration-500 group-hover:text-butter"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <GeoGlyph
                kind={step.glyph}
                color={step.color}
                className="size-9 transition-transform duration-500 ease-out-expo group-hover:rotate-12 group-hover:scale-110"
              />
            </div>
            <h3 className="mt-16 text-display-md">{t(`steps.${step.key}.title`)}</h3>
            <p className="mt-3 text-ink-muted">{t(`steps.${step.key}.body`)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
