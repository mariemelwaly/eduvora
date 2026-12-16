import type { Vec3 } from "../layout";
import type { WorldTheme } from "../types";
import { businessKit } from "./business";
import type { ThemeKit } from "./kit";
import { lifeKit } from "./life";
import { mathKit } from "./math";
import { networkKit } from "./network";
import { neutralKit } from "./neutral";
import { physicsKit } from "./physics";

export const KITS: Record<WorldTheme, ThemeKit> = {
  neutral: neutralKit,
  business: businessKit,
  network: networkKit,
  life: lifeKit,
  math: mathKit,
  physics: physicsKit,
};

/** Where the engine puts the halo, the station label and the chapter label in each world. */
export const PLACEMENT: Record<WorldTheme, { ringY: number; labelY: number; chapterLabel: (r: number) => Vec3 }> = {
  neutral: { ringY: 0.27, labelY: 1.55, chapterLabel: (r) => [0, -0.35, r + 0.5] },
  business: { ringY: 0.08, labelY: 2.7, chapterLabel: (r) => [0, 0.3, r + 1.4] },
  network: { ringY: 0.06, labelY: 1.9, chapterLabel: (r) => [0, 0.1, r + 1.2] },
  life: { ringY: -0.62, labelY: 0.95, chapterLabel: (r) => [0, -r - 0.4, 0] },
  math: { ringY: -0.5, labelY: 1.05, chapterLabel: (r) => [0, -0.2, r * 1.1 + 0.6] },
  physics: { ringY: 0.02, labelY: 1.5, chapterLabel: () => [0, 0.2, 1.9] },
};
