"use client";

import dynamic from "next/dynamic";
import { useRenderMode } from "../shared/useRenderMode";
import { WorldFallback } from "./WorldFallback";
import type { WorldStation } from "./types";

// three.js + R3F load only in the browser, after the page is interactive.
const WorldScene = dynamic(() => import("./WorldScene"), { ssr: false });

/**
 * Public entry point of the Learning World.
 * Pass already-translated strings and an `onSelect` callback: this module stays free of i18n and routing.
 */
export function WorldVisual({
  label,
  stations,
  onSelect,
  className,
}: {
  label: string;
  stations: WorldStation[];
  onSelect: (conceptId: string) => void;
  className?: string;
}) {
  const mode = useRenderMode();

  return (
    <div role="img" aria-label={label} className={className}>
      {mode === "3d" ? (
        <WorldScene stations={stations} onSelect={onSelect} className="absolute inset-0" />
      ) : (
        <WorldFallback stations={stations} className="absolute inset-0 size-full p-6" />
      )}
    </div>
  );
}
