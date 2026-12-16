"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { routes } from "@/config/brand";
import { leaveDemo } from "@/features/session/actions";
import { cn } from "@/lib/cn";
import { SpaceIcon } from "./SpaceIcon";

/**
 * Account disclosure: name, demo badge, Settings, Leave demo.
 * A disclosure (button + panel of links), not an ARIA menu — simpler and fully keyboard-friendly.
 */
export function AccountMenu({
  displayName,
  isDemo,
  placement = "up",
}: {
  displayName: string;
  isDemo: boolean;
  /** Sidebar opens upwards; the mobile top bar opens downwards. */
  placement?: "up" | "down";
}) {
  const t = useTranslations("space");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        root.current?.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initial = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full items-center gap-3 rounded-md p-2 text-start transition-colors hover:bg-forest/[0.05]",
          placement === "down" && "w-auto",
        )}
      >
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-butter font-display font-bold">
          {initial}
        </span>
        <span className={cn("grid min-w-0", placement === "down" && "sr-only")}>
          <span className="truncate text-sm font-semibold">{displayName}</span>
          {isDemo && <span className="text-xs text-ink-muted">{t("demo.badge")}</span>}
        </span>
        {/* Name = visible text first, then the purpose (WCAG 2.5.3). */}
        <span className="sr-only"> – {t("account.menu")}</span>
      </button>

      <div
        id={panelId}
        hidden={!open}
        className={cn(
          "absolute z-50 w-60 rounded-md border border-line bg-paper p-1.5 shadow-lift",
          placement === "up" ? "start-0 bottom-full mb-2" : "end-0 top-full mt-2",
        )}
      >
        <div className="border-b border-line px-3 py-2.5">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          {isDemo && <p className="text-xs text-ink-muted">{t("demo.badge")}</p>}
        </div>
        <Link
          href={routes.space.settings}
          onClick={() => setOpen(false)}
          className="mt-1 flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium hover:bg-forest/[0.05]"
        >
          <SpaceIcon name="settings" />
          {t("account.settings")}
        </Link>
        {isDemo && (
          <form action={leaveDemo}>
            <input type="hidden" name="locale" value={locale} />
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium hover:bg-forest/[0.05]"
            >
              <SpaceIcon name="leave" />
              {t("account.leave")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
