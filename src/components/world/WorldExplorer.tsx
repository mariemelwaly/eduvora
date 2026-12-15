"use client";

import { useRouter } from "@/i18n/navigation";
import { WorldVisual, type WorldStation } from "@/three/world";

/** Connects the 3D world (no routing inside src/three) to the app's locale-aware router. */
export function WorldExplorer({
  stations,
  hrefs,
  label,
}: {
  stations: WorldStation[];
  hrefs: Record<string, string>;
  label: string;
}) {
  const router = useRouter();
  return (
    <WorldVisual
      stations={stations}
      onSelect={(id) => hrefs[id] && router.push(hrefs[id])}
      label={label}
      className="relative h-[60vh] min-h-[22rem] w-full overflow-hidden rounded-lg border border-line bg-paper"
    />
  );
}
