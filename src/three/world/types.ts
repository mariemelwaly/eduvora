/** One station of the Learning World = one concept. Strings arrive already translated. */
export type WorldStation = {
  id: string;
  title: string;
  /** 0-based chapter index: stations of a chapter sit together on the path. */
  chapter: number;
  shape: "stack" | "diamond" | "cube" | "torus" | "sphere";
  status: "not_started" | "in_progress" | "mastered" | "needs_review";
  /** The station the adaptive engine suggests next (it pulses). */
  recommended: boolean;
};
