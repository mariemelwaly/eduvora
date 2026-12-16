"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { cn } from "@/lib/cn";
import { stations, type StationId } from "./stations";
import { ChallengeDemo, DiscoveryDemo, ExperimentDemo, MasteryDemo, VisualDemo } from "./StationDemos";

const demos: Record<StationId, () => React.JSX.Element> = {
  discovery: DiscoveryDemo,
  visual: VisualDemo,
  experiment: ExperimentDemo,
  challenge: ChallengeDemo,
  mastery: MasteryDemo,
};

/**
 * Tabbed preview of the five stations (WAI-ARIA tabs pattern):
 * arrow keys move between stations, Home/End jump to the ends, RTL-aware.
 */
export function LearningPreview() {
  const t = useTranslations("landing.preview");
  const [active, setActive] = useState<StationId>("discovery");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();

  const activeIndex = stations.findIndex((s) => s.id === active);
  const station = stations[activeIndex];
  const Demo = demos[active];

  function focusTab(index: number) {
    const next = (index + stations.length) % stations.length;
    setActive(stations[next].id);
    tabRefs.current[next]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === forward || e.key === "ArrowDown") focusTab(activeIndex + 1);
    else if (e.key === backward || e.key === "ArrowUp") focusTab(activeIndex - 1);
    else if (e.key === "Home") focusTab(0);
    else if (e.key === "End") focusTab(stations.length - 1);
    else return;
    e.preventDefault();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
      {/* Station list */}
      <div
        role="tablist"
        aria-label={t("listLabel")}
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:col-span-4 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {stations.map((s, i) => {
          const selected = s.id === active;
          return (
            <button
              key={s.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              id={`${baseId}-tab-${s.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(s.id)}
              className={cn(
                "group flex min-w-[15rem] shrink-0 snap-start items-center gap-4 rounded-lg border p-4 text-start transition-all duration-500 ease-out-expo lg:min-w-0",
                selected
                  ? "border-forest bg-forest text-cream shadow-lift"
                  : "border-line bg-paper hover:border-forest/30 hover:bg-paper",
              )}
            >
              <span
                className={cn(
                  "grid size-12 shrink-0 place-items-center rounded-md transition-colors duration-500",
                  selected ? "bg-cream/10" : "bg-cream",
                )}
              >
                <GeoGlyph
                  kind={s.glyph}
                  color={selected && s.color === "forest" ? "cream" : s.color}
                  className="size-7 transition-transform duration-500 ease-out-expo group-hover:scale-110"
                />
              </span>
              <span className="grid gap-0.5">
                <span className={cn("text-xs font-semibold", selected ? "text-sage" : "text-ink-muted")}>
                  {t("stationNumber", { number: String(i + 1).padStart(2, "0") })}
                </span>
                <span className="font-display text-lg leading-tight font-bold">{t(`stations.${s.id}.name`)}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active station */}
      <div
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${active}`}
        tabIndex={0}
        className="relative isolate flex min-h-[30rem] flex-col overflow-hidden rounded-xl border border-line bg-paper p-6 shadow-soft sm:p-8 lg:col-span-8 lg:p-10"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-ink-muted">{t("sampleCourse")}</p>
            <h3 className="mt-2 text-display-md">{t(`stations.${active}.name`)}</h3>
            <p className="mt-2 max-w-md text-ink-muted">{t(`stations.${active}.summary`)}</p>
          </div>
          <span className="rounded-full bg-sage-wash px-3 py-1.5 text-xs font-semibold">{t("sampleBadge")}</span>
        </div>

        <div key={active} className="mt-8 flex flex-1 animate-rise flex-col justify-center">
          <Demo />
        </div>

        <GeoGlyph
          kind={station.glyph}
          color={station.color}
          className="pointer-events-none absolute -end-10 -bottom-10 -z-10 size-48 opacity-[0.08]"
        />
      </div>
    </div>
  );
}
