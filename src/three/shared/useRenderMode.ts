"use client";

import { useSyncExternalStore } from "react";

/**
 * Decides whether a 3D scene may run on this device.
 *  - "pending": server render / first paint → show the static fallback
 *  - "3d":      WebGL available and the user accepts motion
 *  - "static":  no WebGL, or `prefers-reduced-motion: reduce`
 */
export type RenderMode = "pending" | "3d" | "static";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
let webglSupport: boolean | undefined;

/** Cached WebGL probe (true when a WebGL context can be created). */
export function hasWebGL(): boolean {
  if (webglSupport === undefined) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      webglSupport = gl !== null;
      // Free the probe context right away; browsers cap the number of live contexts.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getSnapshot(): RenderMode {
  if (!hasWebGL()) return "static";
  return window.matchMedia(REDUCED_MOTION).matches ? "static" : "3d";
}

const getServerSnapshot = (): RenderMode => "pending";

export function useRenderMode(): RenderMode {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
