import { getTranslations } from "next-intl/server";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";

const items = ["upload", "discover", "visualize", "experiment", "challenge", "master"] as const;
const separators: Array<{ kind: GlyphKind; color: GlyphColor }> = [
  { kind: "sphere", color: "butter" },
  { kind: "torus", color: "coral" },
  { kind: "diamond", color: "sage" },
];

/** Slow band of verbs. The track is forced LTR so the loop math works in every locale. */
export async function Marquee() {
  const t = await getTranslations("landing.marquee");
  const words = items.map((key) => t(`items.${key}`));

  const track = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {words.map((word, i) => {
        const sep = separators[i % separators.length];
        return (
          <li key={word} className="flex items-center">
            <span className="px-6 font-display text-[clamp(2.25rem,1.4rem+3.6vw,4.5rem)] leading-none font-bold sm:px-10">
              {word}
            </span>
            <GeoGlyph kind={sep.kind} color={sep.color} className="size-7 sm:size-9" />
          </li>
        );
      })}
    </ul>
  );

  return (
    <section aria-label={t("label")} className="px-2 sm:px-3">
      <div className="on-dark overflow-hidden rounded-xl bg-forest py-8 text-cream sm:py-10">
        <div dir="ltr" className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {track(false)}
          {track(true)}
        </div>
      </div>
    </section>
  );
}
