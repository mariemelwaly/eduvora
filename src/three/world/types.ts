/** Strings arrive already translated: nothing in src/three knows about i18n or routing. */

export type StationShape = "stack" | "diamond" | "cube" | "torus" | "sphere";
export type StationStatus = "not_started" | "in_progress" | "mastered" | "needs_review";
export type ChapterState = "locked" | "available" | "completed";

/** One station of the Learning World = one concept. */
export type WorldStation = {
  id: string;
  title: string;
  /** Concept type glyph (same vocabulary as the 2D UI). */
  shape: StationShape;
  status: StationStatus;
  /** The station the adaptive engine suggests next (it glows and pulses). */
  recommended: boolean;
};

/** One chapter = one floating district of the world, with its stations on it. */
export type WorldChapter = {
  id: string;
  /** 1-based, as shown to the learner. */
  index: number;
  title: string;
  state: ChapterState;
  mastered: number;
  stations: WorldStation[];
};

/** What the world is looking at: the whole course, or one chapter. */
export type WorldFocus = { chapterId: string | null; stationId: string | null };

export type WorldHandlers = {
  onFocusChapter: (chapterId: string | null) => void;
  onSelectStation: (stationId: string) => void;
};
