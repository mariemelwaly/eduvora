"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { LessonActivity } from "@/types/domain";

/*
 * The interactive heart of a lesson — one component per activity kind (see LessonActivity).
 * Practice only: feedback is instant and local; mastery comes from the server-graded quiz.
 * Generated text uses dir="auto" so a course in another language than the UI still reads right.
 */

export function Activity({ activity }: { activity: LessonActivity }) {
  switch (activity.kind) {
    case "cards":
      return <CardsActivity cards={activity.cards} />;
    case "chain":
      return <ChainActivity links={activity.links} />;
    case "worked":
      return <WorkedActivity problem={activity.problem} steps={activity.steps} result={activity.result} />;
    case "steps":
      return <SequenceActivity steps={activity.steps} orderable={activity.orderable} />;
    case "scenario":
      return <ScenarioActivity situation={activity.situation} question={activity.question} options={activity.options} />;
  }
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-muted">{children}</p>;
}

/* ------------------------------------------------------------------ cards */

function CardsActivity({ cards }: { cards: Extract<LessonActivity, { kind: "cards" }>["cards"] }) {
  const t = useTranslations("lesson.flow.cards");
  const [flipped, setFlipped] = useState<boolean[]>(() => cards.map(() => false));
  const [seen, setSeen] = useState<Set<number>>(() => new Set());

  const flip = (i: number) => {
    setFlipped((f) => f.map((v, k) => (k === i ? !v : v)));
    setSeen((s) => new Set(s).add(i));
  };

  return (
    <div className="grid gap-4">
      <Hint>{t("hint")}</Hint>
      <ul className="grid gap-3 sm:grid-cols-2">
        {cards.map((card, i) => (
          <li key={i} className="perspective-[1200px]">
            <button
              type="button"
              aria-pressed={flipped[i]}
              onClick={() => flip(i)}
              className="group/card grid h-full w-full text-start"
            >
              <span
                className={cn(
                  "grid h-full transform-3d motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out-expo",
                  flipped[i] && "rotate-y-180",
                )}
              >
                {/* Front: the term. */}
                <span
                  aria-hidden={flipped[i]}
                  className={cn(
                    "grid min-h-40 content-between gap-4 rounded-lg border p-5 backface-hidden [grid-area:1/1] motion-safe:transition-[border-color,box-shadow]",
                    seen.has(i) ? "border-line bg-paper" : "border-forest/25 bg-butter-wash",
                    "group-hover/card:border-forest/45 group-hover/card:shadow-soft",
                  )}
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
                    <span className="tabular-nums">
                      {i + 1}/{cards.length}
                    </span>
                    {seen.has(i) && (
                      <svg aria-hidden viewBox="0 0 20 20" className="size-4 text-forest">
                        <path d="m5 10.5 3.2 3L15 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                  <span dir="auto" className="font-display text-xl leading-snug font-bold">
                    {card.term}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <svg aria-hidden viewBox="0 0 20 20" className="size-3.5">
                      <path d="M4 10a6 6 0 0 1 10.2-4.3M16 10a6 6 0 0 1-10.2 4.3M14.5 3v3h-3M5.5 17v-3h3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {t("front")}
                  </span>
                </span>
                {/* Back: the meaning (+ example). */}
                <span
                  aria-hidden={!flipped[i]}
                  className="grid min-h-40 content-center gap-2 rounded-lg border border-sage bg-sage-wash p-5 rotate-y-180 backface-hidden [grid-area:1/1]"
                >
                  <span dir="auto" className="text-xs font-bold tracking-[0.08em] text-forest uppercase">
                    {card.term}
                  </span>
                  <span dir="auto" className="font-medium">
                    {card.meaning}
                  </span>
                  {card.example && (
                    <span dir="auto" className="text-sm text-ink-muted">
                      <span className="font-semibold text-forest">{t("example")}: </span>
                      {card.example}
                    </span>
                  )}
                  <span className="sr-only">{t("backSide")}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="text-sm font-semibold text-forest">
        {t("explored", { count: String(seen.size), total: String(cards.length) })}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ chain */

function DownArrow() {
  return (
    <svg aria-hidden viewBox="0 0 20 28" className="mx-auto h-7 w-5 text-forest/50">
      <path d="M10 2v20M4 16l6 7 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChainActivity({ links }: { links: Extract<LessonActivity, { kind: "chain" }>["links"] }) {
  const t = useTranslations("lesson.flow.chain");
  const [revealed, setRevealed] = useState(0);

  return (
    <div className="grid gap-4">
      <Hint>{t("hint")}</Hint>
      <ol className="grid gap-3">
        {links.map((link, i) => (
          <li key={i} className={cn("grid gap-1", i > revealed && "opacity-40")}>
            <p dir="auto" className="rounded-md border border-line bg-paper p-4 font-semibold">
              {link.cause}
            </p>
            <DownArrow />
            <span className="sr-only">{t("leadsTo")}</span>
            {i < revealed ? (
              <p dir="auto" className="rounded-md border border-sage bg-sage-wash p-4 motion-safe:animate-rise">
                {link.effect}
              </p>
            ) : (
              <button
                type="button"
                disabled={i !== revealed}
                onClick={() => setRevealed(i + 1)}
                className="rounded-md border-2 border-dashed border-forest/30 p-4 text-sm font-semibold text-forest hover:border-forest disabled:cursor-not-allowed"
              >
                {t("reveal")}
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ----------------------------------------------------------------- worked */

function WorkedActivity({ problem, steps, result }: { problem: string; steps: string[]; result: string }) {
  const t = useTranslations("lesson.flow.worked");
  const [shown, setShown] = useState(0); // steps shown; steps.length + 1 → result shown
  const resultShown = shown > steps.length;

  return (
    <div className="grid gap-4">
      <Hint>{t("hint")}</Hint>
      <div className="rounded-lg border border-forest/30 bg-butter-wash p-5">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">{t("problem")}</p>
        <p dir="auto" className="mt-1 font-display text-lg font-bold">
          {problem}
        </p>
      </div>
      <ol className="grid gap-2" aria-live="polite">
        {steps.slice(0, shown).map((step, i) => (
          <li key={i} className="flex items-start gap-3 rounded-md border border-line bg-paper p-3 motion-safe:animate-rise">
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-forest font-display text-xs font-bold text-cream">
              {i + 1}
            </span>
            <span className="sr-only">{t("step", { index: String(i + 1) })}: </span>
            <span dir="auto" className="pt-0.5">
              {step}
            </span>
          </li>
        ))}
      </ol>
      {resultShown ? (
        <div role="status" className="rounded-lg border-2 border-sage bg-sage-wash p-5">
          <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">{t("result")}</p>
          <p dir="auto" className="mt-1 font-display text-xl font-bold">
            {result}
          </p>
        </div>
      ) : (
        <button type="button" onClick={() => setShown(shown + 1)} className={buttonClasses({ variant: "outline", className: "w-fit" })}>
          {shown < steps.length ? t("nextStep") : t("showResult")}
        </button>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- sequence */

/** Deterministic shuffle (same on server and client) that never returns the original order. */
function shuffled(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = (i * 7 + 3) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order.every((v, i) => v === i)) order.reverse();
  return order;
}

function SequenceActivity({ steps, orderable }: { steps: string[]; orderable: boolean }) {
  const t = useTranslations("lesson.flow.sequence");
  const [phase, setPhase] = useState<"watch" | "order">("watch");
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const pool = useMemo(() => shuffled(steps.length), [steps.length]);
  const verdict = useRef<HTMLParagraphElement>(null);

  if (phase === "watch") {
    return (
      <div className="grid gap-4">
        <p className="text-sm font-semibold text-forest">{t("watch")}</p>
        <ol className="flex gap-1.5" aria-hidden>
          {steps.map((_, i) => (
            <li key={i} className={cn("h-1.5 flex-1 rounded-full", i <= current ? "bg-forest" : "bg-forest/15")} />
          ))}
        </ol>
        <div aria-live="polite" className="grid min-h-32 content-center gap-2 rounded-lg border border-forest/30 bg-butter-wash p-6">
          <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
            {t("step", { index: String(current + 1), total: String(steps.length) })}
          </p>
          <p dir="auto" className="font-display text-lg font-bold">
            {steps[current]}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={current === 0} onClick={() => setCurrent(current - 1)} className={buttonClasses({ variant: "ghost" })}>
            {t("previous")}
          </button>
          {current < steps.length - 1 ? (
            <button type="button" onClick={() => setCurrent(current + 1)} className={buttonClasses({ variant: "outline" })}>
              {t("next")}
            </button>
          ) : (
            orderable && (
              <button type="button" onClick={() => setPhase("order")} className={buttonClasses({})}>
                {t("tryOrder")}
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  const remaining = pool.filter((i) => !picked.includes(i));
  const correctCount = picked.filter((step, position) => step === position).length;
  const perfect = checked && correctCount === steps.length;

  return (
    <div className="grid gap-4">
      <p className="text-sm font-semibold text-forest">{t("tryOrder")}</p>
      <Hint>{t("orderHint")}</Hint>

      <div className="grid gap-2">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">{t("yourOrder")}</p>
        <ol className="grid gap-2">
          {picked.map((step, position) => {
            const ok = step === position;
            return (
              <li
                key={step}
                className={cn(
                  "flex items-start gap-3 rounded-md border p-3",
                  !checked ? "border-forest/40 bg-paper" : ok ? "border-sage bg-sage-wash" : "border-coral bg-coral-wash",
                )}
              >
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-forest font-display text-xs font-bold text-cream">
                  {position + 1}
                </span>
                <span dir="auto" className="flex-1 pt-0.5">
                  {steps[step]}
                </span>
                {checked && <span className="sr-only">{ok ? "✓" : "✗"}</span>}
              </li>
            );
          })}
          {picked.length === 0 && <li className="rounded-md border-2 border-dashed border-line p-3 text-sm text-ink-muted">…</li>}
        </ol>
      </div>

      {remaining.length > 0 && (
        <div className="grid gap-2">
          <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">{t("left")}</p>
          <ul className="grid gap-2">
            {remaining.map((step) => (
              <li key={step}>
                <button
                  type="button"
                  onClick={() => setPicked([...picked, step])}
                  className="w-full rounded-md border border-line bg-paper p-3 text-start hover:border-forest/50"
                >
                  <span dir="auto">{steps[step]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p ref={verdict} tabIndex={-1} aria-live="polite" className={cn("text-sm font-semibold outline-none", perfect ? "text-forest" : "text-coral-deep")}>
        {checked && (perfect ? t("perfect") : t("partial", { count: String(correctCount), total: String(steps.length) }))}
      </p>

      <div className="flex flex-wrap gap-3">
        {!checked && picked.length > 0 && (
          <button type="button" onClick={() => setPicked(picked.slice(0, -1))} className={buttonClasses({ variant: "ghost" })}>
            {t("undo")}
          </button>
        )}
        {!checked && remaining.length === 0 && (
          <button
            type="button"
            onClick={() => {
              setChecked(true);
              // The button disappears: keep keyboard focus on the verdict.
              requestAnimationFrame(() => verdict.current?.focus());
            }}
            className={buttonClasses({})}
          >
            {t("check")}
          </button>
        )}
        {checked && !perfect && (
          <button
            type="button"
            onClick={() => {
              setPicked([]);
              setChecked(false);
            }}
            className={buttonClasses({ variant: "outline" })}
          >
            {t("retry")}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setPhase("watch");
            setCurrent(0);
            setPicked([]);
            setChecked(false);
          }}
          className={buttonClasses({ variant: "ghost" })}
        >
          {t("rewatch")}
        </button>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- scenario */

function ScenarioActivity({
  situation,
  question,
  options,
}: Omit<Extract<LessonActivity, { kind: "scenario" }>, "kind">) {
  const t = useTranslations("lesson.flow.scenario");
  const [chosen, setChosen] = useState<number | null>(null);
  const [tried, setTried] = useState<Set<number>>(() => new Set());
  const pick = chosen === null ? null : options[chosen];

  return (
    <div className="grid gap-4">
      <Hint>{t("hint")}</Hint>
      <blockquote dir="auto" className="rounded-lg border-s-4 border-butter bg-paper p-5 text-lg">
        {situation}
      </blockquote>
      <p dir="auto" className="font-semibold">
        {question}
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {options.map((option, i) => {
          const state = chosen === i ? (option.correct ? "right" : "wrong") : tried.has(i) ? "wrong" : null;
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={chosen === i}
                disabled={pick?.correct === true || tried.has(i)}
                onClick={() => {
                  setChosen(i);
                  if (!option.correct) setTried((s) => new Set(s).add(i));
                }}
                className={cn(
                  "w-full rounded-md border p-4 text-start font-medium disabled:cursor-default",
                  state === "right" ? "border-sage bg-sage-wash" : state === "wrong" ? "border-coral bg-coral-wash" : "border-line bg-paper hover:border-forest/50",
                )}
              >
                <span dir="auto">{option.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">
        {pick && (
          <p dir="auto" className={cn("rounded-md p-4 text-sm", pick.correct ? "bg-sage-wash" : "bg-coral-wash")}>
            {pick.feedback}
          </p>
        )}
      </div>
      {pick && !pick.correct && tried.size < options.length - 1 && (
        <button type="button" onClick={() => setChosen(null)} className={buttonClasses({ variant: "outline", className: "w-fit" })}>
          {t("tryAgain")}
        </button>
      )}
    </div>
  );
}
