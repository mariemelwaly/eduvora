import { getTranslations } from "next-intl/server";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { sectionIds } from "./sectionIds";

/** Mirrors the adaptive engine's concept types (see src/features/adaptive later). */
const pairs: Array<{
  key: "definition" | "relationship" | "calculation" | "procedure" | "application";
  glyph: GlyphKind;
  color: GlyphColor;
}> = [
  { key: "definition", glyph: "stack", color: "butter" },
  { key: "relationship", glyph: "diamond", color: "coral" },
  { key: "calculation", glyph: "cube", color: "sage" },
  { key: "procedure", glyph: "torus", color: "sage" },
  { key: "application", glyph: "sphere", color: "butter" },
];

const loop = ["attempt", "signal", "adapt"] as const;

export async function AdaptiveLearning() {
  const t = await getTranslations("landing.adaptive");

  return (
    <Section id={sectionIds.adaptive} tone="paper" aria-labelledby="adaptive-title">
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-12">
        <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
          <SectionHeading id="adaptive-title" eyebrow={t("eyebrow")} title={t("title")} intro={t("intro")} />
        </div>

        <div className="lg:col-span-7">
          <div
            aria-hidden
            className="mb-3 hidden grid-cols-[1fr_auto_1.3fr] gap-6 px-6 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted sm:grid"
          >
            <span>{t("typeLabel")}</span>
            <span className="w-6" />
            <span>{t("activityLabel")}</span>
          </div>

          <ul className="grid gap-3">
            {pairs.map((p) => (
              <li
                key={p.key}
                className="group grid items-center gap-x-6 gap-y-3 rounded-lg border border-line bg-cream p-5 transition-all duration-500 ease-out-expo hover:border-forest hover:bg-forest hover:text-cream sm:grid-cols-[1fr_auto_1.3fr] sm:p-6"
              >
                <span className="flex items-center gap-3">
                  <GeoGlyph kind={p.glyph} color={p.color} className="size-7 transition-transform duration-500 group-hover:rotate-12" />
                  <span className="font-semibold">
                    <span className="sr-only">{t("typeLabel")}: </span>
                    {t(`pairs.${p.key}.type`)}
                  </span>
                </span>
                <ArrowIcon className="hidden size-6 text-coral transition-transform duration-500 ease-out-expo group-hover:translate-x-1.5 sm:block rtl:group-hover:-translate-x-1.5" />
                <span className="grid gap-1">
                  <span className="font-display text-xl font-bold sm:text-2xl">
                    <span className="sr-only">{t("activityLabel")}: </span>
                    {t(`pairs.${p.key}.activity`)}
                  </span>
                  <span className="text-sm text-ink-muted transition-colors duration-500 group-hover:text-cream/70">
                    {t(`pairs.${p.key}.example`)}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          {/* The feedback loop */}
          <div className="mt-10 rounded-xl bg-butter-wash p-7 sm:p-9">
            <h3 className="text-display-md">{t("loop.title")}</h3>
            <ol className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-4">
              {loop.map((step, i) => (
                <li key={step} className="relative">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-full bg-forest font-display font-bold text-butter">
                      {i + 1}
                    </span>
                    {i < loop.length - 1 && (
                      <span aria-hidden className="hidden h-px flex-1 border-t-2 border-dashed border-forest/25 sm:block" />
                    )}
                    {i === loop.length - 1 && (
                      <svg aria-hidden viewBox="0 0 24 24" className="hidden size-6 text-coral sm:block rtl:-scale-x-100">
                        <path
                          d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                  <h4 className="mt-4 font-display text-lg font-bold">{t(`loop.steps.${step}.title`)}</h4>
                  <p className="mt-1.5 text-[0.95rem] text-ink-muted">{t(`loop.steps.${step}.body`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Section>
  );
}
