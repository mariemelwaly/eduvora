"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";

const POLL_MS = 2000;

/**
 * Follows a course while it's being analyzed: polls GET /api/courses/:id and re-renders the
 * page (server components) whenever the real pipeline step or status changes.
 */
export function ProcessingWatcher({ courseId, step }: { courseId: string; step: string | null }) {
  const t = useTranslations("courses.detail");
  const router = useRouter();
  const last = useRef(step);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { status: string; step: string | null };
          const key = data.status === "processing" ? data.step : data.status;
          if (key !== last.current) {
            last.current = key;
            router.refresh();
            if (data.status !== "processing") return;
          }
        }
      } catch {
        // Network hiccup: try again on the next tick.
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [courseId, router]);

  return <p className="text-sm text-ink-muted">{t("processingLive")}</p>;
}
