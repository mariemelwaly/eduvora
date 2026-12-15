import type { ActivityKind, AnalysisEngine, ConceptType, LearningLanguage, LessonActivity, LessonActivityKind, PageRange } from "@/types/domain";

/** What an analyzer receives: page texts (index 0 = page 1), already trimmed to the analysis limit. */
export type AnalysisInput = {
  title: string;
  language: LearningLanguage;
  pages: string[];
};

/** Pipeline steps an analyzer reports as it really moves through them. */
export type AnalysisStep = "identifying_chapters" | "analyzing_concepts" | "generating_activities";
export type OnStep = (step: AnalysisStep) => Promise<void>;

export type DraftConcept = {
  title: string;
  summary: string;
  type: ConceptType;
  pages: PageRange;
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
};

export type DraftLesson = {
  activityKind: ActivityKind;
  bigIdea: string;
  activity: LessonActivity;
  keyPoints: string[];
  explanation: string;
  quiz: DraftQuestion[];
};

/** lessons[c][k] is the lesson for chapters[c].concepts[k]. */
export type AnalysisResult = {
  engine: AnalysisEngine;
  chapters: DraftChapter[];
  lessons: DraftLesson[][];
};

export const MAX_CHAPTERS = 8;
export const MAX_CONCEPTS_PER_CHAPTER = 5;
export const QUESTIONS_PER_LESSON = 3;

/** Which activity genuinely fits each kind of concept. */
export const ACTIVITY_FOR_TYPE: Record<ConceptType, LessonActivityKind> = {
  definition: "cards",
  relationship: "chain",
  calculation: "worked",
  procedure: "steps",
  application: "scenario",
};
