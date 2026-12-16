"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { enterDemo } from "@/features/session/actions";
import { buttonClasses } from "@/components/ui/Button";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { cn } from "@/lib/cn";

const points = ["notAuth", "sample", "notSaved", "expires"] as const;

/**
 * "Continue with Demo Account". Two steps on purpose: the visitor reads what a demo session is
 * (not a sign-in, sample data, nothing saved, 2-hour limit) before the temporary session starts.
 */
export function DemoAccessCard() {
  const t = useTranslations("auth.demo");
  const locale = useLocale();
  const [confirming, setConfirming] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Move focus into the confirmation when it opens; give it back when it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (confirming) headingRef.current?.focus();
    else if (wasOpen.current) triggerRef.current?.focus();
    wasOpen.current = confirming;
  }, [confirming]);

  return (
    <section className="rounded-lg border border-line bg-sage-wash p-6">
      {!confirming ? (
        <div className="grid gap-4">
          <div className="flex items-start gap-3">
            <GeoGlyph kind="sphere" color="butter" className="mt-0.5 size-7" />
            <div>
              <h2 className="font-display text-lg font-bold">{t("title")}</h2>
              <p className="mt-1 text-sm text-ink-muted">{t("body")}</p>
            </div>
          </div>
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={false}
            aria-controls={panelId}
            onClick={() => setConfirming(true)}
            className={buttonClasses({ variant: "outline", className: "w-full bg-paper" })}
          >
            {t("button")}
          </button>
        </div>
      ) : (
        <div id={panelId} className="grid animate-rise gap-4">
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-lg font-bold outline-none">
            {t("confirmTitle")}
          </h2>
          <ul className="grid gap-2.5 text-sm">
            {points.map((key) => (
              <li key={key} className="flex gap-2.5">
                <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" />
                <span className={cn(key === "notAuth" && "font-semibold")}>{t(`points.${key}`)}</span>
              </li>
            ))}
          </ul>
          <form action={enterDemo} className="mt-1 flex flex-wrap gap-2">
            <input type="hidden" name="locale" value={locale} />
            <SubmitButton label={t("confirm")} />
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={buttonClasses({ variant: "ghost" })}
            >
              {t("cancel")}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClasses({ variant: "primary" })}>
      <span>{label}</span>
      <ArrowIcon />
    </button>
  );
}
