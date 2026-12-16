import type { PdfDocument } from "@/lib/pdf/types";
import type { ActivityKind, AnalysisEngine, ConceptType, CoverageNote, LearningLanguage, LessonActivity, LessonActivityKind, PageRange } from "@/types/domain";

/** What an analyzer receives: page texts (index 0 = page 1), already trimmed to the analysis limit. */
export type AnalysisInput = {
  title: string;
  language: LearningLanguage;
  pages: string[];
  /** The structured document (headings, lists, tables…) the page texts come from. */
  document?: PdfDocument;
};

/** A verbatim quote of the PDF that supports a piece of content. */
export type Evidence = { pages: PageRange; quote: string };

/** Pipeline steps an analyzer reports as it really moves through them. */
export type AnalysisStep = "identifying_chapters" | "analyzing_concepts" | "generating_activities";
export type OnStep = (step: AnalysisStep) => Promise<void>;

export type DraftConcept = {
  title: string;
  summary: string;
  type: ConceptType;
  pages: PageRange;
  /** The sentence of the PDF that defines the concept, as quoted by the AI (checked by grounding). */
  quote?: string;
};

export type DraftChapter = {
  title: string;
  pages: PageRange;
  concepts: DraftConcept[];
};

export type DraftQuestion = {
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  /** The passage that proves the right answer (required to pass grounding). */
  evidence?: Evidence;
  /** How the question works, so grounding checks it the right way (absent = a statement question). */
  kind?: "statement" | "term" | "order" | "cause" | "value";
};

export type DraftLesson = {
  activityKind: ActivityKind;
  bigIdea: string;
  /** null when no activity can be built honestly from the PDF (the lesson skips that step). */
  activity: LessonActivity | null;
  keyPoints: string[];
  explanation: string;
  quiz: DraftQuestion[];
  /** The concept's own passage (verbatim), when the analyzer knows it exactly. */
  source?: Evidence;
  /** Verbatim quotes the content is based on (AI analysis): what grounding checks paraphrases against. */
  evidence?: Evidence[];
};

export type { CoverageNote } from "@/types/domain";

/** lessons[c][k] is the lesson for chapters[c].concepts[k]. */
export type AnalysisResult = {
  engine: AnalysisEngine;
  chapters: DraftChapter[];
  lessons: DraftLesson[][];
  coverage?: CoverageNote[];
};

export const MAX_CHAPTERS = 8;
export const MAX_CONCEPTS_PER_CHAPTER = 6;
export const QUESTIONS_PER_LESSON = 3;

/** Which activity genuinely fits each kind of concept. */
export const ACTIVITY_FOR_TYPE: Record<ConceptType, LessonActivityKind> = {
  definition: "cards",
  relationship: "chain",
  calculation: "worked",
  procedure: "steps",
  application: "scenario",
};
