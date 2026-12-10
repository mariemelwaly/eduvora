import { getTranslations } from "next-intl/server";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";

const points: Array<{ key: "grounded" | "adaptive" | "languages"; glyph: GlyphKind; color: GlyphColor }> = [
  { key: "grounded", glyph: "stack", color: "cream" },
  { key: "adaptive", glyph: "torus", color: "coral" },
  { key: "languages", glyph: "sphere", color: "butter" },
];

/** The brand side of the auth screens: forest panel, editorial type, flat geometry (no 3D). */
export async function AuthPanel() {
  const t = await getTranslations("auth.panel");
  const common = await getTranslations("common.brand");

  return (
    <aside className="on-dark relative isolate hidden overflow-hidden rounded-xl bg-forest p-12 text-cream lg:flex lg:flex-col lg:justify-between xl:p-16">
      {/* Decorative composition */}
      <div aria-hidden className="absolute -end-16 -top-16 -z-10 size-80 opacity-90">
        <GeoGlyph kind="torus" color="coral" className="size-full" />
      </div>
      <div aria-hidden className="absolute end-24 bottom-40 -z-10 size-28 rotate-12">
        <GeoGlyph kind="cube" color="sage" className="size-full" />
      </div>
      <div aria-hidden className="absolute end-10 bottom-16 -z-10 size-16">
        <GeoGlyph kind="sphere" color="butter" className="size-full" />
      </div>

      <p className="font-display text-xl font-bold text-butter">{common("tagline")}</p>

      <div>
        <p className="max-w-md font-display text-[clamp(2.25rem,1.2rem+2.2vw,3.5rem)] leading-[var(--leading-heading)] font-bold tracking-[var(--tracking-heading)]">
          {t("title")}
        </p>
        <ul className="mt-10 grid gap-4">
          {points.map((p) => (
            <li key={p.key} className="flex items-center gap-3 text-cream/85">
              <GeoGlyph kind={p.glyph} color={p.color} className="size-6" />
              {t(`points.${p.key}`)}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
