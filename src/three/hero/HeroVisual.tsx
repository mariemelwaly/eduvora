"use client";

import dynamic from "next/dynamic";
import { useRenderMode } from "../shared/useRenderMode";
import { HeroFallback } from "./HeroFallback";

// three.js + R3F (~250 kB) load only in the browser, after the page is interactive.
const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => <HeroFallback className="absolute inset-0 size-full" />,
});

/**
 * Public entry point of the hero visual.
 * Pass an already-translated `label`: this module stays free of i18n and page code.
 */
export function HeroVisual({ label, className }: { label: string; className?: string }) {
  const mode = useRenderMode();

  return (
    <div role="img" aria-label={label} className={className}>
      {mode === "3d" ? (
        <HeroScene className="absolute inset-0" />
      ) : (
        <HeroFallback className="absolute inset-0 size-full" />
      )}
    </div>
  );
}
