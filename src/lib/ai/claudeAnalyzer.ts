import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { suggestedActivity } from "@/features/progress/suggestedActivity";
import type { ConceptType, LearningLanguage } from "@/types/domain";
import {
  MAX_CHAPTERS,
  MAX_CONCEPTS_PER_CHAPTER,
  QUESTIONS_PER_LESSON,
  type AnalysisInput,
  type AnalysisResult,
  type DraftChapter,
  type DraftLesson,
  type DraftQuestion,
  type OnStep,
} from "./types";

/*
 * AI ANALYSIS with Claude (Messages API, structured JSON output).
 *   call 1  outline: chapters + concepts with page references       → identifying_chapters / analyzing_concepts
 *   call 2  lessons: explanation, key points, quiz — one per chapter → generating_activities (in parallel)
 * Everything the model returns is validated and clamped before it is stored.
 */

const MODEL = process.env.EDUVORA_CLAUDE_MODEL || "claude-opus-5-5";
const CONCEPT_TYPES: ConceptType[] = ["definition", "relationship", "calculation", "procedure", "application"];
const LANGUAGE_NAMES: Record<LearningLanguage, string> = { en: "English", fr: "French", ar: "Modern Standard Arabic" };

/** True when the server has Claude credentials and AI wasn't switched off (EDUVORA_AI=local). */
export function isClaudeConfigured() {
  if (process.env.EDUVORA_AI === "local") return false;
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client: Anthropic | null = null;
function getClient() {
  // Fail fast so the offline analyzer can take over; analysis runs in the background anyway.
  client ??= new Anthropic({ timeout: 180_000, maxRetries: 1 });
  return client;
}

export async function analyzeWithClaude(input: AnalysisInput, onStep: OnStep): Promise<AnalysisResult> {
  const document = input.pages.map((text, i) => `<page number="${i + 1}">\n${text}\n</page>`).join("\n");
  const pageCount = input.pages.length;
  const language = LANGUAGE_NAMES[input.language];

  /* ---- call 1: outline */
  await onStep("identifying_chapters");
  const outline = await askJson<Outline>(
    [
      `You analyze a course PDF for EDUVORA, a learning app. The course is titled "${input.title}".`,
      `Identify its chapters (at most ${MAX_CHAPTERS}, in course order) and, in each, its key concepts (2 to ${MAX_CONCEPTS_PER_CHAPTER}) — the ideas a student must master.`,
      `For every chapter and concept give the 1-based PDF page range where it appears (pages 1 to ${pageCount}).`,
      `Concept "type": definition (what something is), relationship (how things affect each other), calculation (formulas, numeric work, complexity), procedure (ordered steps, algorithms, processes), application (using ideas in real situations).`,
      `"summary": 1–2 sentences, faithful to the PDF — never add facts that aren't in it.`,
      `Write every title and summary in ${language}, even if the PDF is in another language.`,
      `Skip tables of contents, exercises lists, bibliographies and administrative text.`,
    ].join("\n"),
    `<course>\n${document}\n</course>`,
    outlineSchema,
  );

  await onStep("analyzing_concepts");
  const chapters = normalizeOutline(outline, pageCount);
  if (chapters.length === 0) throw new Error("Claude returned no usable concepts");

  /* ---- call 2: lessons, one request per chapter */
  await onStep("generating_activities");
  const lessons = await Promise.all(
    chapters.map(async (chapter) => {
      const excerpt = input.pages
        .slice(chapter.pages.from - 1, chapter.pages.to)
        .map((text, i) => `<page number="${chapter.pages.from + i}">\n${text}\n</page>`)
        .join("\n");
      const list = chapter.concepts
        .map((c, i) => `${i}. ${c.title} (${c.type}, pages ${c.pages.from}–${c.pages.to}): ${c.summary}`)
        .join("\n");
      const raw = await askJson<LessonsOut>(
        [
          `You write short interactive lessons for EDUVORA from a chapter of a course PDF.`,
          `For EACH concept listed (use its index as conceptIndex), write:`,
          `- "explanation": a clear explanation for a student, 3–5 sentences, grounded in the chapter text;`,
          `- "keyPoints": 3 short takeaways;`,
          `- "quiz": exactly ${QUESTIONS_PER_LESSON} multiple-choice questions with 4 choices each, one correct ("answerIndex", 0-based), testing understanding rather than recall of wording; plausible wrong choices; "explanation" says why the answer is right and cites the page ("p. N").`,
          `Only use facts from the chapter text. Write everything in ${language}.`,
        ].join("\n"),
        `<chapter title="${escapeAttr(chapter.title)}">\n${excerpt}\n</chapter>\n<concepts>\n${list}\n</concepts>`,
        lessonsSchema,
      );
      return normalizeLessons(raw, chapter);
    }),
  );

  return { engine: "claude", chapters, lessons };
}

/* ------------------------------------------------------------------ api */

async function askJson<T>(system: string, user: string, schema: Record<string, unknown>): Promise<T> {
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    // On a policy decline, the API re-runs the request on a fallback model it picks.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined to analyze this document");
  if (response.stop_reason === "max_tokens") throw new Error("Claude response was cut off (max_tokens)");
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("Claude returned no text");
  return JSON.parse(text.text) as T;
}

function escapeAttr(s: string) {
  return s.replace(/[<>"&]/g, " ");
}

/* --------------------------------------------------------------- schemas */

type Outline = {
  chapters: Array<{
    title: string;
    fromPage: number;
    toPage: number;
    concepts: Array<{ title: string; summary: string; type: string; fromPage: number; toPage: number }>;
  }>;
};

type LessonsOut = {
  lessons: Array<{
    conceptIndex: number;
    explanation: string;
    keyPoints: string[];
    quiz: Array<{ prompt: string; choices: string[]; answerIndex: number; explanation: string }>;
  }>;
};

const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const str = { type: "string" };
const int = { type: "integer" };

const outlineSchema = obj({
  chapters: {
    type: "array",
    items: obj({
      title: str,
      fromPage: int,
      toPage: int,
      concepts: {
        type: "array",
        items: obj({ title: str, summary: str, type: { type: "string", enum: CONCEPT_TYPES }, fromPage: int, toPage: int }),
      },
    }),
  },
});

const lessonsSchema = obj({
  lessons: {
    type: "array",
    items: obj({
      conceptIndex: int,
      explanation: str,
      keyPoints: { type: "array", items: str },
      quiz: { type: "array", items: obj({ prompt: str, choices: { type: "array", items: str }, answerIndex: int, explanation: str }) },
    }),
  },
});

/* ------------------------------------------------------------- validation */

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.trim().slice(0, max) : "");

function pageRange(from: unknown, to: unknown, pageCount: number) {
  const f = Math.min(Math.max(1, Math.round(Number(from) || 1)), pageCount);
  const t = Math.min(Math.max(f, Math.round(Number(to) || f)), pageCount);
  return { from: f, to: t };
}

function normalizeOutline(outline: Outline, pageCount: number): DraftChapter[] {
  return (outline.chapters ?? [])
    .slice(0, MAX_CHAPTERS)
    .map((ch) => ({
      title: clean(ch.title, 120),
      pages: pageRange(ch.fromPage, ch.toPage, pageCount),
      concepts: (ch.concepts ?? [])
        .slice(0, MAX_CONCEPTS_PER_CHAPTER)
        .map((c) => ({
          title: clean(c.title, 120),
          summary: clean(c.summary, 600),
          type: (CONCEPT_TYPES as string[]).includes(c.type) ? (c.type as ConceptType) : "definition",
          pages: pageRange(c.fromPage, c.toPage, pageCount),
        }))
        .filter((c) => c.title && c.summary),
    }))
    .filter((ch) => ch.title && ch.concepts.length > 0);
}

function normalizeLessons(raw: LessonsOut, chapter: DraftChapter): DraftLesson[] {
  return chapter.concepts.map((concept, index) => {
    const found = raw.lessons?.find((l) => l.conceptIndex === index);
    const quiz: DraftQuestion[] = (found?.quiz ?? [])
      .map((q) => ({
        prompt: clean(q.prompt, 400),
        choices: (q.choices ?? []).map((c) => clean(c, 240)).filter(Boolean).slice(0, 4),
        answerIndex: Number(q.answerIndex),
        explanation: clean(q.explanation, 600),
      }))
      .filter((q) => q.prompt && q.choices.length >= 2 && Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.choices.length)
      .slice(0, QUESTIONS_PER_LESSON + 1);
    if (!found || quiz.length === 0) throw new Error(`Claude returned no valid lesson for "${concept.title}"`);
    return {
      activityKind: suggestedActivity(concept.type, undefined),
      explanation: clean(found.explanation, 2000) || concept.summary,
      keyPoints: (found.keyPoints ?? []).map((k) => clean(k, 240)).filter(Boolean).slice(0, 5),
      quiz,
    };
  });
}
