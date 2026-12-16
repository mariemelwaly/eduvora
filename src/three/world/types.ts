/**
 * Public data contract of the Learning World. Plain, already-translated values only:
 * this folder never imports i18n, routing or data code (see src/three/README.md).
 */
export type WorldConcept = {
  id: string;
  /** Concept title, shown on hover. */
  label: string;
  /** The learner passed this concept's quiz. */
  done: boolean;
};

export type WorldStation = {
  id: string;
  /** Short station caption, e.g. "Chapter 2". */
  caption: string;
  /** Chapter title. */
  label: string;
  concepts: WorldConcept[];
};
