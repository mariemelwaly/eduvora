import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { cn } from "@/lib/cn";
import { sectionIds } from "./sectionIds";

export async function Features() {
  const t = await getTranslations("landing.features");

  return (
    <Section id={sectionIds.features} tone="forest" inset aria-labelledby="features-title">
      <SectionHeading id="features-title" eyebrow={t("eyebrow")} title={t("title")} dot="butter" />

      <div className="mt-16 grid gap-4 lg:mt-20 lg:grid-cols-6 lg:gap-5">
        {/* Grounded — the core promise, so it gets the butter card */}
        <FeatureCard
          tone="butter"
          className="lg:col-span-4"
          title={t("items.grounded.title")}
          body={t("items.grounded.body")}
          visual={<SourceMock tag={t("items.grounded.tag")} />}
          wide
        />
        <FeatureCard
          className="lg:col-span-2"
          title={t("items.map.title")}
          body={t("items.map.body")}
          visual={<MapMock />}
        />
        <FeatureCard
          className="lg:col-span-2"
          title={t("items.activities.title")}
          body={t("items.activities.body")}
          visual={
            <div className="flex gap-2">
              <GeoGlyph kind="cube" color="sage" />
              <GeoGlyph kind="torus" color="coral" />
              <GeoGlyph kind="triangle" color="butter" />
              <GeoGlyph kind="sphere" color="cream" />
            </div>
          }
        />
        <FeatureCard
          className="lg:col-span-2"
          title={t("items.adaptive.title")}
          body={t("items.adaptive.body")}
          visual={<AdaptiveMock />}
        />
        <FeatureCard
          className="lg:col-span-2"
          title={t("items.languages.title")}
          body={t("items.languages.body")}
          visual={
            <div className="flex items-baseline gap-4 font-display text-4xl font-bold">
              <span lang="en">Aa</span>
              <span lang="fr" className="text-sage">
                Éé
              </span>
              <span lang="ar" className="font-[family-name:var(--font-plex-arabic)] text-butter">
                أب
              </span>
            </div>
          }
        />
        <FeatureCard
          className="lg:col-span-6"
          title={t("items.progress.title")}
          body={t("items.progress.body")}
          visual={<ProgressMock />}
          wide
        />
      </div>
    </Section>
  );
}

function FeatureCard({
  title,
  body,
  visual,
  tone = "dark",
  wide = false,
  className,
}: {
  title: string;
  body: string;
  visual: ReactNode;
  tone?: "dark" | "butter";
  wide?: boolean;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group flex flex-col justify-between gap-10 rounded-lg p-7 transition-transform duration-500 ease-out-expo hover:-translate-y-1 sm:p-8",
        tone === "butter" ? "bg-butter text-forest" : "border border-line-dark bg-forest-soft text-cream",
        wide && "lg:flex-row lg:items-end lg:gap-12",
        className,
      )}
    >
      <div aria-hidden className={cn(wide && "lg:order-2 lg:flex-1")}>
        {visual}
      </div>
      <div className={cn(wide && "lg:max-w-md")}>
        <h3 className="text-display-md">{title}</h3>
        <p className={cn("mt-3", tone === "butter" ? "text-forest/80" : "text-cream/75")}>{body}</p>
      </div>
    </article>
  );
}

/** A miniature PDF page with one highlighted sentence and its source tag. */
function SourceMock({ tag }: { tag: string }) {
  return (
    <div className="relative ms-auto max-w-sm rounded-md bg-paper p-5 shadow-lift transition-transform duration-500 ease-out-expo group-hover:-rotate-1">
      <div className="h-2.5 w-1/2 rounded-full bg-forest" />
      <div className="mt-4 grid gap-2">
        <div className="h-1.5 w-full rounded-full bg-sage/70" />
        <div className="h-1.5 w-11/12 rounded-full bg-sage/70" />
        <div className="h-3 w-2/3 rounded-sm bg-butter" />
        <div className="h-1.5 w-10/12 rounded-full bg-sage/70" />
        <div className="h-1.5 w-3/4 rounded-full bg-sage/70" />
      </div>
      <span className="absolute -top-3 end-5 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-cream">
        {tag}
      </span>
    </div>
  );
}

function MapMock() {
  return (
    <svg viewBox="0 0 200 90" className="h-24 w-full max-w-[16rem]">
      <g stroke="var(--color-sage)" strokeWidth="1.5" strokeDasharray="4 4" fill="none">
        <path d="M30 45 L100 20 L170 45 M100 20 L100 72 M30 45 L100 72 L170 45" />
      </g>
      <circle cx="100" cy="20" r="11" fill="var(--color-butter)" />
      <circle cx="30" cy="45" r="8" fill="var(--color-coral)" />
      <circle cx="170" cy="45" r="8" fill="var(--color-sage)" />
      <circle cx="100" cy="72" r="8" fill="var(--color-cream)" />
    </svg>
  );
}

function AdaptiveMock() {
  return (
    <div className="flex items-end gap-1.5">
      {[30, 46, 38, 60, 72, 88].map((h, i) => (
        <span
          key={i}
          style={{ height: `${h}px` }}
          className={cn("w-5 rounded-t-md", i === 2 ? "bg-coral" : i === 5 ? "bg-butter" : "bg-sage/70")}
        />
      ))}
    </div>
  );
}

function ProgressMock() {
  const bars = [
    { w: "100%", c: "bg-sage" },
    { w: "72%", c: "bg-butter" },
    { w: "40%", c: "bg-coral" },
  ];
  return (
    <div className="grid w-full gap-3">
      {bars.map((b, i) => (
        <div key={i} className="h-3 overflow-hidden rounded-full bg-cream/10">
          <div style={{ width: b.w }} className={cn("h-full rounded-full", b.c)} />
        </div>
      ))}
    </div>
  );
}
