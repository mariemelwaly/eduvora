"use client";

import { useEffect } from "react";

/**
 * Concept links (`/space/courses/<id>#concept-<id>`) point into content that streams in
 * after navigation, so the browser's own jump to the hash happens before the target exists.
 * Rendered inside that streamed content, this scrolls to the target once it's mounted.
 * It picks the *visible* match: pages kept alive in hidden <Activity> can contain the same id.
 */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const target = [...document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`)].find(
      (el) => el.getClientRects().length > 0,
    );
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, []);
  return null;
}
