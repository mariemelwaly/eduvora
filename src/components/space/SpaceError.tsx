"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { apiConfigured } from "@/config/api";
import { buttonClasses } from "@/components/ui/Button";
import { GeoGlyph } from "@/components/ui/GeoGlyph";

/**
 * Shown when a space page fails to load. With the backend configured, the usual cause is that
 * the backend isn't running, so we say that plainly. (Production hides error details from us.)
 */
export function SpaceError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("space.backendError");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto my-10 grid max-w-xl gap-4 rounded-lg border border-coral/70 bg-coral-wash p-7">
      <GeoGlyph kind="diamond" color="coral" className="size-9" />
      <h1 className="font-display text-xl font-bold">{apiConfigured ? t("title") : t("generic")}</h1>
      {apiConfigured && <p>{t("body")}</p>}
      <button type="button" onClick={retry} className={buttonClasses({ className: "w-fit" })}>
        {t("retry")}
      </button>
    </div>
  );
}
