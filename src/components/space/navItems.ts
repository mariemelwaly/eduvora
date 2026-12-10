import { routes } from "@/config/brand";
import type { SpaceIconName } from "./SpaceIcon";

export type SpaceNavItem = { key: "overview" | "courses" | "upload" | "progress" | "settings"; href: string; icon: SpaceIconName };

/** Primary sections, in the order they appear in the sidebar and the mobile tab bar. */
export const primaryNav: SpaceNavItem[] = [
  { key: "overview", href: routes.space.overview, icon: "overview" },
  { key: "courses", href: routes.space.courses, icon: "courses" },
  { key: "progress", href: routes.space.progress, icon: "progress" },
];

export const uploadNav: SpaceNavItem = { key: "upload", href: routes.space.upload, icon: "upload" };
export const settingsNav: SpaceNavItem = { key: "settings", href: routes.space.settings, icon: "settings" };
