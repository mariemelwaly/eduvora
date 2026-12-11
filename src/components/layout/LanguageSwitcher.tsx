"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/** Short visual labels; the full language name is exposed to assistive tech. */
const shortLabels: Record<Locale, string> = { en: "EN", fr: "FR", ar: "ع" };

export function LanguageSwitcher({
  className,
  tone = "light",
}: {
  className?: string;
  /** Surface the switcher sits on. */
  tone?: "light" | "dark";
}) {
  const t = useTranslations("common.language");
  const current = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function select(locale: Locale) {
    if (locale === current) return;
    startTransition(() => {
      router.replace(pathname, { locale, scroll: false });
    });
  }

  return (
    <div
      role="group"
      aria-label={t("label")}
      dir="ltr"
      className={cn(
        "inline-flex items-center rounded-full border border-current/15 p-1 transition-opacity",
        isPending && "opacity-60",
        className,
      )}
    >
      {routing.locales.map((locale) => {
        const active = locale === current;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            onClick={() => select(locale)}
            aria-pressed={active}
            title={t(locale)}
            className={cn(
              "h-8 min-w-9 rounded-full px-2.5 text-xs font-semibold transition-colors duration-300",
              locale === "ar" && "font-[family-name:var(--font-plex-arabic)] text-sm",
              active
                ? tone === "light"
                  ? "bg-forest text-cream"
                  : "bg-butter text-forest"
                : "hover:bg-current/[0.07]",
            )}
          >
            {/* Accessible name = visible code + full name ("EN English"), per WCAG 2.5.3. */}
            {shortLabels[locale]}
            <span className="sr-only"> {t(locale)}</span>
          </button>
        );
      })}
    </div>
  );
}
