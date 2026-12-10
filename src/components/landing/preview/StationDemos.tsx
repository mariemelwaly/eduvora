"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { cn } from "@/lib/cn";

/*
 * Small, self-contained demos for the landing preview.
 * All content is SAMPLE content (a biology chapter) from the message files — no backend involved.
 */

function SourceTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-ink-muted">
      <span aria-hidden className="size-1.5 rounded-full bg-coral" />
      {children}
    </span>
  );
}

/* ---------------- 1. Discovery Gate — flip cards ---------------- */

const cardKeys = ["chlorophyll", "light", "calvin"] as const;
const cardAccents = ["bg-butter", "bg-sage", "bg-coral"];

export function DiscoveryDemo() {
  const t = useTranslations("landing.preview.discovery");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  return (
    <div>
      <p className="mb-4 text-sm text-ink-muted">{t("flipHint")}</p>
      <ul className="grid gap-3 sm:grid-cols-3">
        {cardKeys.map((key, i) => {
          const open = Boolean(revealed[key]);
          return (
            <li key={key} className="[perspective:1000px]">
              <button
                type="button"
                aria-pressed={open}
                onClick={() => setRevealed((r) => ({ ...r, [key]: !r[key] }))}
                className={cn(
                  "relative grid h-32 w-full sm:h-44 text-start transition-transform duration-700 ease-out-expo [transform-style:preserve-3d]",
                  open && "[transform:rotateY(180deg)]",
                )}
              >
                {/* Front */}
                <span className="absolute inset-0 flex flex-col justify-between rounded-lg border border-line bg-cream p-5 [backface-visibility:hidden]">
                  <span aria-hidden className={cn("size-3 rounded-full", cardAccents[i])} />
                  <span className="font-display text-xl leading-tight font-bold">{t(`cards.${key}.term`)}</span>
                </span>
                {/* Back */}
                <span
                  aria-hidden={!open}
                  className="absolute inset-0 flex flex-col justify-between rounded-lg bg-forest p-5 text-cream [backface-visibility:hidden] [transform:rotateY(180deg)]"
                >
                  <span className="text-[0.95rem] leading-snug">{t(`cards.${key}.definition`)}</span>
                  <span className="text-xs font-semibold text-butter">{t(`cards.${key}.page`)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------- 2. Visual Lab — inputs → process → outputs ---------------- */

export function VisualDemo() {
  const t = useTranslations("landing.preview.visual");
  const inputs = [
    { label: t("light"), c: "bg-butter" },
    { label: t("water"), c: "bg-sage" },
    { label: t("co2"), c: "bg-cream border border-line" },
  ];
  const outputs = [
    { label: t("glucose"), c: "bg-butter" },
    { label: t("oxygen"), c: "bg-sage" },
  ];

  return (
    <div>
      <div className="grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <NodeColumn title={t("inputs")} nodes={inputs} />
        <div className="flex items-center justify-center gap-3 py-2 md:flex-col md:py-0">
          <ArrowIcon className="size-6 rotate-90 text-sage md:rotate-0 rtl:md:-scale-x-100" />
          <div className="grid size-36 place-items-center rounded-full bg-forest p-4 text-center font-display text-lg font-bold text-cream shadow-lift sm:size-40">
            {t("process")}
          </div>
          <ArrowIcon className="size-6 rotate-90 text-sage md:rotate-0 rtl:md:-scale-x-100" />
        </div>
        <NodeColumn title={t("outputs")} nodes={outputs} />
      </div>
      <div className="mt-6">
        <SourceTag>{t("page")}</SourceTag>
      </div>
    </div>
  );
}

function NodeColumn({ title, nodes }: { title: string; nodes: Array<{ label: string; c: string }> }) {
  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{title}</p>
      <ul className="grid gap-2">
        {nodes.map((n) => (
          <li key={n.label} className="flex items-center gap-3 rounded-md border border-line bg-cream px-4 py-3 font-medium">
            <span aria-hidden className={cn("size-3.5 rounded-full", n.c)} />
            {n.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- 3. Experiment Zone — light vs. rate ---------------- */

/** Saturating response: fast rise, then a plateau (light stops being the limiting factor). */
const rate = (light: number) => 100 * (1 - Math.exp(-light / 26));
const PLATEAU_FROM = 60;

export function ExperimentDemo() {
  const t = useTranslations("landing.preview.experiment");
  const [light, setLight] = useState(35);
  const sliderId = useId();

  const W = 320;
  const H = 150;
  const path = Array.from({ length: 41 }, (_, i) => {
    const x = (i / 40) * 100;
    return `${i === 0 ? "M" : "L"}${(x / 100) * W} ${H - (rate(x) / 100) * H}`;
  }).join(" ");
  const cx = (light / 100) * W;
  const cy = H - (rate(light) / 100) * H;
  const plateau = light >= PLATEAU_FROM;

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.1fr] md:items-center">
      <div>
        <label htmlFor={sliderId} className="font-semibold">
          {t("sliderLabel")}
        </label>
        <input
          id={sliderId}
          dir="ltr"
          type="range"
          min={0}
          max={100}
          value={light}
          onChange={(e) => setLight(Number(e.target.value))}
          aria-valuetext={`${light}%`}
          className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-sage/40 accent-forest"
        />
        <div dir="ltr" className="mt-2 flex justify-between text-xs text-ink-muted">
          <span>{t("low")}</span>
          <span>{t("high")}</span>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "mt-6 rounded-md p-4 text-[0.95rem] transition-colors duration-500",
            plateau ? "bg-coral-wash" : "bg-butter-wash",
          )}
        >
          {plateau ? t("plateau") : t("rising")}
        </p>
        <div className="mt-4">
          <SourceTag>{t("page")}</SourceTag>
        </div>
      </div>

      <figure className="rounded-lg border border-line bg-cream p-5">
        <figcaption className="mb-3 flex items-baseline justify-between text-sm font-semibold">
          <span>{t("resultLabel")}</span>
          <span className="font-display text-2xl" dir="ltr">
            {Math.round(rate(light))}%
          </span>
        </figcaption>
        <svg viewBox={`-8 -8 ${W + 16} ${H + 16}`} className="w-full" aria-hidden>
          <path d={`M0 ${H} H${W}`} stroke="var(--color-line)" strokeWidth="1.5" />
          <path d={path} fill="none" stroke="var(--color-forest)" strokeWidth="2.5" strokeLinecap="round" />
          <path d={`M${cx} ${H} V${cy}`} stroke="var(--color-coral)" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx={cx} cy={cy} r="8" fill="var(--color-butter)" stroke="var(--color-forest)" strokeWidth="2" />
        </svg>
      </figure>
    </div>
  );
}

/* ---------------- 4. Challenge Arena — one question, instant feedback ---------------- */

const options = ["thylakoid", "stroma", "mitochondria"] as const;
const CORRECT = "stroma";

export function ChallengeDemo() {
  const t = useTranslations("landing.preview.challenge");
  const [picked, setPicked] = useState<(typeof options)[number] | null>(null);
  const answered = picked !== null;
  const right = picked === CORRECT;

  return (
    <fieldset>
      <legend className="font-display text-xl font-bold sm:text-2xl">{t("question")}</legend>
      <div className="mt-5 grid gap-2.5">
        {options.map((key, i) => {
          const isPicked = picked === key;
          const reveal = answered && (isPicked || key === CORRECT);
          return (
            <button
              key={key}
              type="button"
              disabled={answered}
              aria-pressed={isPicked}
              onClick={() => setPicked(key)}
              className={cn(
                "flex items-center gap-4 rounded-md border px-4 py-3.5 text-start font-medium transition-all duration-300",
                !answered && "border-line bg-cream hover:-translate-y-0.5 hover:border-forest/40 hover:shadow-soft",
                reveal && key === CORRECT && "border-forest bg-sage-wash",
                reveal && key !== CORRECT && "border-coral bg-coral-wash",
                answered && !reveal && "border-line bg-cream opacity-55",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full border text-sm font-bold",
                  reveal && key === CORRECT ? "border-forest bg-forest text-cream" : "border-line",
                )}
              >
                {String.fromCharCode(65 + i)}
              </span>
              {t(`options.${key}`)}
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="min-h-[5.5rem]">
        {answered && (
          <div
            className={cn(
              "mt-4 flex animate-rise flex-wrap items-center justify-between gap-3 rounded-md p-4",
              right ? "bg-forest text-cream" : "bg-coral-wash",
            )}
          >
            <p className="max-w-lg text-[0.95rem]">{right ? t("correct") : t("incorrect")}</p>
            <div className="flex items-center gap-2">
              <span className={cn("text-xs font-semibold", right ? "text-butter" : "text-coral-deep")}>
                {t("source")}
              </span>
              {!right && (
                <button
                  type="button"
                  onClick={() => setPicked(null)}
                  className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-cream transition-transform active:scale-95"
                >
                  {t("retry")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </fieldset>
  );
}

/* ---------------- 5. Mastery Portal — concept status ---------------- */

const mastery = [
  { key: "chlorophyll", value: 100, status: "mastered", bar: "bg-sage" },
  { key: "light", value: 72, status: "inProgress", bar: "bg-butter" },
  { key: "calvin", value: 40, status: "review", bar: "bg-coral" },
] as const;

export function MasteryDemo() {
  const t = useTranslations("landing.preview");

  return (
    <div>
      <ul className="grid gap-5">
        {mastery.map((m) => (
          <li key={m.key}>
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <span className="font-display text-lg font-bold">{t(`discovery.cards.${m.key}.term`)}</span>
              <span className="text-sm text-ink-muted">
                {t(`mastery.${m.status}`)} · <span dir="ltr">{t("mastery.percent", { value: String(m.value) })}</span>
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-forest/[0.07]">
              <div
                style={{ width: `${m.value}%` }}
                className={cn("h-full origin-left rounded-full animate-grow rtl:origin-right", m.bar)}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-8 flex items-center gap-3 rounded-md bg-butter-wash p-4 font-medium">
        <ArrowIcon className="size-5" />
        {t("mastery.next")}
      </p>
    </div>
  );
}
