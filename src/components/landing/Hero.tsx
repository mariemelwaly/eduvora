import { getTranslations } from "next-intl/server";
import { routes } from "@/config/brand";
import { HeroVisual } from "@/three/hero";
import { ButtonAnchor, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";
import { cn } from "@/lib/cn";
import { sectionIds } from "./sectionIds";

const points: Array<{ key: "grounded" | "adaptive" | "languages"; glyph: GlyphKind; color: GlyphColor }> = [
  { key: "grounded", glyph: "stack", color: "forest" },
  { key: "adaptive", glyph: "torus", color: "coral" },
  { key: "languages", glyph: "sphere", color: "butter" },
];

export async function Hero() {
  const t = await getTranslations("landing.hero");

  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <Container className="grid items-center gap-12 pt-10 pb-20 sm:pt-14 lg:grid-cols-12 lg:gap-10 lg:pt-16 lg:pb-28">
        <div className="lg:col-span-7">
          <Eyebrow dot="coral" className="animate-rise">
            {t("eyebrow")}
          </Eyebrow>

          <h1
            id="hero-title"
            className="mt-7 text-[clamp(2.9rem,0.9rem+5.9vw,6.9rem)] leading-[var(--leading-display)] tracking-[var(--tracking-display)]"
          >
            <span className="block animate-rise [animation-delay:80ms]">
              {t("titleLine1")} {t("titleLine2")}
            </span>
            <span className="relative isolate mt-[0.08em] inline-block animate-rise [animation-delay:180ms]">
              <span
                aria-hidden
                className="absolute inset-x-[-0.12em] top-[0.18em] bottom-[0.02em] -z-10 -rotate-1 rounded-[0.25em] bg-butter"
              />
              {t("titleHighlight")}
            </span>
          </h1>

          <p className="mt-8 max-w-xl animate-rise text-lead text-ink-muted [animation-delay:280ms]">
            {t("description")}
          </p>

          <div className="mt-10 flex animate-rise flex-wrap items-center gap-3 [animation-delay:360ms]">
            <ButtonLink href={routes.start} size="lg" arrow>
              {t("primaryCta")}
            </ButtonLink>
            <ButtonAnchor href={`#${sectionIds.how}`} variant="outline" size="lg">
              {t("secondaryCta")}
            </ButtonAnchor>
          </div>

          <ul className="mt-14 grid animate-rise gap-x-8 gap-y-4 border-t border-line pt-6 text-sm font-medium sm:grid-cols-3 [animation-delay:440ms]">
            {points.map((p) => (
              <li key={p.key} className="flex items-center gap-3">
                <GeoGlyph kind={p.glyph} color={p.color} className="size-6" />
                <span>{t(`points.${p.key}`)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative aspect-[5/6] overflow-hidden rounded-xl bg-forest shadow-lift sm:aspect-[4/3] lg:aspect-[5/6]">
            {/* Subtle editorial grid behind the objects */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(var(--color-cream)_1px,transparent_1px),linear-gradient(90deg,var(--color-cream)_1px,transparent_1px)] [background-size:44px_44px]"
            />
            <HeroVisual label={t("visual.label")} className="absolute inset-0" />
          </div>

          {/* Floating chips annotate the picture, which never mirrors — so they use physical left/right, not start/end.
              Decorative: the visual has its own accessible label. */}
          <Chip className="left-4 top-5 sm:-left-6 sm:top-8" tone="cream" delay={600}>
            <span className="size-2 rounded-full bg-coral" />
            {t("visual.chipSource")}
          </Chip>
          <Chip className="right-4 top-[68%] sm:-right-5" tone="butter" delay={760}>
            <span className="size-2 rounded-full bg-forest" />
            {t("visual.chipConcept")}
          </Chip>
          <Chip className="left-5 bottom-5 sm:left-10 sm:-bottom-5" tone="cream" delay={920}>
            <GeoGlyph kind="cube" color="sage" className="size-4" />
            {t("visual.chipActivity")}
          </Chip>
        </div>
      </Container>
    </section>
  );
}

function Chip({
  children,
  className,
  tone,
  delay,
}: {
  children: React.ReactNode;
  className?: string;
  tone: "cream" | "butter";
  delay: number;
}) {
  return (
    <div
      aria-hidden
      style={{ animationDelay: `${delay}ms` }}
      className={cn(
        "absolute z-10 inline-flex animate-rise items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold shadow-lift",
        tone === "cream" ? "bg-paper text-forest" : "bg-butter text-forest",
        className,
      )}
    >
      {children}
    </div>
  );
}
