"use client";

import { Color } from "three";
import type { FC } from "react";
import type { ChapterLayout, Vec3 } from "../layout";
import type { WorldChapter } from "../types";

/*
 * THEME KIT: what makes a subject world look like its subject. The scene engine (WorldScene) owns
 * camera, labels, hit areas, selection, progress rings and the suggested-next beacon; a kit only
 * draws: the environment, each chapter's district, each concept's object, and the links.
 */

export type DistrictProps = {
  chapter: WorldChapter;
  layout: ChapterLayout;
  /** Share of the chapter's concepts mastered (0–1). */
  share: number;
  locked: boolean;
  completed: boolean;
  dimmed: boolean;
  focused: boolean;
  reducedMotion: boolean;
};

export type ObjectProps = {
  object: string;
  /** Mastery colour (cream / butter / sage / coral): applied to the object's main part. */
  accent: string;
  locked: boolean;
  mastered: boolean;
  active: boolean;
  reducedMotion: boolean;
  seed: number;
};

export type LinkProps = { from: Vec3; to: Vec3; kind: "route" | "relation"; lit: boolean; reducedMotion: boolean; seed: number };

export type ThemeKit = {
  background: string;
  fog: [number, number];
  /** Label colours over this world. */
  labels: "on-light" | "on-dark";
  Lights: FC;
  Environment: FC<{ layout: ChapterLayout[]; reducedMotion: boolean }>;
  District: FC<DistrictProps>;
  ConceptObject: FC<ObjectProps>;
  Link: FC<LinkProps>;
};

/** Mixes two colours (brand palette only: variants are mixed from it, never new hues). */
export const mix = (a: string, b: string, t: number) => `#${new Color(a).lerp(new Color(b), t).getHexString()}`;

/** Deterministic pseudo-random numbers: a course's world is always the same. */
export function seeded(seed: number) {
  let s = (Math.abs(Math.floor(seed * 9973)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Standard matte material; `ghost` = locked (see-through, no shine). */
export function Mat({ color, ghost = false, emissive, glow = 0, opacity = 1, wire = false }: { color: string; ghost?: boolean; emissive?: string; glow?: number; opacity?: number; wire?: boolean }) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={0.65}
      metalness={0.05}
      emissive={emissive ?? color}
      emissiveIntensity={ghost ? 0 : glow}
      transparent={ghost || opacity < 1}
      opacity={ghost ? Math.min(opacity, 0.3) : opacity}
      wireframe={wire}
      depthWrite={!(ghost || opacity < 1)}
    />
  );
}

export const midpoint = (a: Vec3, b: Vec3, lift = 0): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift, (a[2] + b[2]) / 2];
