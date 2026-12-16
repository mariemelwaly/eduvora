import "server-only";
import { suggestedActivity } from "@/features/progress/suggestedActivity";
import type { AnalysisEngine, ConceptType, LearningLanguage, LessonActivity, LessonActivityKind } from "@/types/domain";
import { checkQuestion } from "@/lib/grounding/validate";
import { indexDocument, rangeScope, type DocIndex } from "@/lib/grounding/support";
import { activityFromText, bodyText, cardsActivity, compact, similar, splitSentences } from "./textActivities";
import {
  MAX_CHAPTERS,
  MAX_CONCEPTS_PER_CHAPTER,
  QUESTIONS_PER_LESSON,
  ACTIVITY_FOR_TYPE,
  type AnalysisInput,
  type AnalysisResult,
  type DraftChapter,
  type DraftLesson,
  type DraftQuestion,
  type OnStep,
} from "./types";

/*
 * PROVIDER-NEUTRAL AI ANALYSIS: prompts, JSON schemas, the two-call flow and output validation.
 *   call 1  outline: chapters + concepts with page references       → identifying_chapters / analyzing_concepts
 *   call 2  lessons: explanation, key points, quiz — one per chapter → generating_activities (in parallel)
 * A provider (see geminiAnalyzer.ts) only supplies `askJson`. Everything the model returns is
 * validated and clamped before it is stored.
 */

/** Sends one prompt and returns the model's JSON, constrained by `schema`. Throws on any failure. */
export type AskJson = <T>(system: string, user: string, schema: Record<string, unknown>, attachment?: { pdf: Uint8Array }) => Promise<T>;

const CONCEPT_TYPES: ConceptType[] = ["definition", "relationship", "calculation", "procedure", "application"];
const LANGUAGE_NAMES: Record<LearningLanguage, string> = { en: "English", fr: "French", ar: "Modern Standard Arabic" };

export async function runAnalysis(
  input: AnalysisInput,
  onStep: OnStep,
  askJson: AskJson,
  engine: AnalysisEngine,
  pdf?: Uint8Array,
): Promise<AnalysisResult> {
  const pageInfo = (i: number) => input.document?.pages[i];
  const note = (i: number) => {
    const p = pageInfo(i);
    if (!p) return "";
    if (p.status === "scanned") return ` note="scanned page: no text layer"`;
    if (p.status === "unreadable") return ` note="unreadable text"`;
    if (p.figures > 0) return ` note="contains ${p.figures} picture(s) whose content is not in this text"`;
    return "";
  };
  const document = input.pages.map((text, i) => `<page number="${i + 1}"${note(i)}>\n${text}\n</page>`).join("\n");
  // Pictures and scans are not in the text: send the PDF itself so the model can see them.
  const attach = pdf && input.document?.pages.some((p) => p.figures > 0 || p.status === "scanned") ? { pdf } : undefined;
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
      `"quote": copy EXACTLY, character for character, the sentence of the PDF text that defines or introduces the concept (it is checked against the PDF; a concept whose quote isn't found is not shown).`,
      `Base every concept on the text. Content seen only in pictures may be used for a concept only if the text mentions it.`,
      `Write every title and summary in ${language}, even if the PDF is in another language.`,
      `Skip tables of contents, exercises lists, bibliographies and administrative text.`,
    ].join("\n"),
    `<course>\n${document}\n</course>`,
    outlineSchema,
    attach,
  );

  await onStep("analyzing_concepts");
  const chapters = normalizeOutline(outline, pageCount);
  if (chapters.length === 0) throw new Error("The AI returned no usable concepts");

  const index = input.document ? indexDocument(input.document) : null;

  /* ---- call 2: lessons, one request per chapter */
  await onStep("generating_activities");
  const lessons = await Promise.all(
    chapters.map(async (chapter) => {
      const excerpt = input.pages
        .slice(chapter.pages.from - 1, chapter.pages.to)
        .map((text, i) => `<page number="${chapter.pages.from + i}">\n${text}\n</page>`)
        .join("\n");
      const list = chapter.concepts
        .map(
          (c, i) =>
            `${i}. ${c.title} (${c.type}, pages ${c.pages.from}–${c.pages.to}) → activity.kind = "${ACTIVITY_FOR_TYPE[c.type]}": ${c.summary}`,
        )
        .join("\n");
      const raw = await askJson<LessonsOut>(
        [
          `You design short, visual, interactive lessons for EDUVORA from a chapter of a course PDF.`,
          `EDUVORA is NOT a reader: learners discover each concept through an activity, and only read more on demand. Keep every visible text very short.`,
          `For EACH concept listed (use its index as conceptIndex):`,
          `- "bigIdea": the concept in ONE sentence of at most 15 words.`,
          `- "activity": fill ONLY the fields of the kind given for that concept; leave the other fields empty ("" or []):`,
          `  • cards (definitions): "cards" = 2–4 cards {term, meaning ≤ 15 words, example ≤ 15 words taken from the text or ""}; the first card is the concept itself, the others are terms it is easily confused with or made of.`,
          `  • chain (relationships): "links" = 2–4 ordered cause→effect links {cause ≤ 10 words, effect ≤ 12 words}; each effect may be the next cause.`,
          `  • worked (calculations): ONLY a worked example or exercise that is IN the text, with its own numbers: "problem" (≤ 25 words), "steps" = 2–5 solving steps (≤ 15 words each), "result" = the answer the text gives. No example in the text → leave it empty.`,
          `  • steps (procedures): "steps" = 3–7 steps in the correct order, ≤ 12 words each (the app shuffles them into an ordering challenge).`,
          `  • scenario (applications): "situation" = an example or case described IN the text (≤ 35 words; never invent one), "question" ≤ 15 words, "options" = 3–4 options {text ≤ 12 words, correct (exactly one true), feedback ≤ 20 words}.`,
          `- "keyPoints": 2–3 takeaways, ≤ 12 words each, that ADD to the big idea (no repetition).`,
          `- "explanation": the complete explanation (3–6 sentences) for learners who ask "explain more". Keep every important fact from the text here.`,
          `- "quiz": exactly ${QUESTIONS_PER_LESSON} multiple-choice questions testing understanding: prompt ≤ 25 words, 4 choices ≤ 12 words each, exactly ONE correct ("answerIndex", 0-based); wrong choices must be clearly false according to the text (never another true statement about the concept); "quote" = the sentence of the text, copied EXACTLY, that proves the right answer; "explanation" ≤ 25 words saying why, citing the page ("p. N").`,
          `- "evidence": 1–5 sentences copied EXACTLY from the chapter text that everything you wrote for this concept is based on.`,
          `Only use facts from the chapter text — never invent data, numbers, formulas or examples. Every number and formula you write must appear in the text exactly. Content is checked against the PDF: anything unsupported is removed. Write everything in ${language}.`,
        ].join("\n"),
        `<chapter title="${escapeAttr(chapter.title)}">\n${excerpt}\n</chapter>\n<concepts>\n${list}\n</concepts>`,
        lessonsSchema,
      );
      const lessons = normalizeLessons(raw, chapter, input);
      return index ? repairQuizzes(lessons, chapter, excerpt, index, input, askJson, language) : lessons;
    }),
  );

  return { engine, chapters, lessons };
}

/* ----------------------------------------------------------- repair round */

/**
 * Concepts left with fewer than 2 verifiable questions get ONE more request, which lists exactly
 * why the previous ones were rejected. Whatever is still unverifiable is removed later by grounding.
 */
async function repairQuizzes(
  lessons: DraftLesson[],
  chapter: DraftChapter,
  excerpt: string,
  index: DocIndex,
  input: AnalysisInput,
  askJson: AskJson,
  language: string,
): Promise<DraftLesson[]> {
  const weak: Array<{ k: number; reasons: string[] }> = [];
  lessons.forEach((lesson, k) => {
    const concept = chapter.concepts[k];
    const ctx = { title: concept.title, conceptScope: rangeScope(index, concept.pages.from, concept.pages.to), index, language: input.language };
    const reasons: string[] = [];
    let ok = 0;
    for (const q of lesson.quiz) {
      const v = checkQuestion(q, ctx);
      if (v.ok) ok++;
      else reasons.push(`"${q.prompt.slice(0, 80)}": ${v.why}`);
    }
    if (ok < 2) weak.push({ k, reasons });
  });
  if (weak.length === 0) return lessons;
  try {
    const raw = await askJson<{ quizzes: Array<{ conceptIndex: number; quiz: LessonsOut["lessons"][number]["quiz"] }> }>(
      [
        `You write multiple-choice questions for EDUVORA from a chapter of a course PDF. Previous questions were rejected by an automatic check against the PDF; the reasons are listed.`,
        `For each concept listed, write ${QUESTIONS_PER_LESSON} new questions: exactly one right answer that the text states; wrong choices clearly false according to the text;`,
        `"quote" = the sentence of the text, copied EXACTLY, that proves the right answer; numbers and formulas exactly as in the text. Write in ${language}.`,
      ].join("\n"),
      `<chapter>\n${excerpt}\n</chapter>\n<concepts>\n${weak
        .map(({ k, reasons }) => `${k}. ${chapter.concepts[k].title}\n   rejected: ${reasons.join(" | ") || "no question"}`)
        .join("\n")}\n</concepts>`,
      repairSchema,
    );
    return lessons.map((lesson, k) => {
      const fresh = raw.quizzes?.find((x) => x.conceptIndex === k);
      if (!fresh || !weak.some((w) => w.k === k)) return lesson;
      const extra = (fresh.quiz ?? [])
        .map((q) => ({
          prompt: clean(q.prompt, 300),
          choices: (q.choices ?? []).map((c) => clean(c, 160)).filter(Boolean).slice(0, 4),
          answerIndex: Number(q.answerIndex),
          explanation: clean(q.explanation, 300),
          evidence: q.quote ? { quote: clean(q.quote, 600), pages: chapter.concepts[k].pages } : undefined,
        }))
        .filter((q) => q.prompt && q.choices.length >= 2 && Number.isInteger(q.answerIndex));
      return { ...lesson, quiz: [...lesson.quiz, ...extra] };
    });
  } catch (e) {
    console.error("[eduvora] quiz repair request failed:", e);
    return lessons;
  }
}

/* --------------------------------------------------------------- schemas */

type Outline = {
  chapters: Array<{
    title: string;
    fromPage: number;
    toPage: number;
    concepts: Array<{ title: string; summary: string; quote?: string; type: string; fromPage: number; toPage: number }>;
  }>;
};

type RawActivity = {
  kind: string;
  cards: Array<{ term: string; meaning: string; example: string }>;
  links: Array<{ cause: string; effect: string }>;
  problem: string;
  steps: string[];
  result: string;
  situation: string;
  question: string;
  options: Array<{ text: string; correct: boolean; feedback: string }>;
};

type LessonsOut = {
  lessons: Array<{
    conceptIndex: number;
    bigIdea: string;
    activity: RawActivity;
    explanation: string;
    keyPoints: string[];
    evidence?: string[];
    quiz: Array<{ prompt: string; choices: string[]; answerIndex: number; quote?: string; explanation: string }>;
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
        items: obj({ title: str, summary: str, quote: str, type: { type: "string", enum: CONCEPT_TYPES }, fromPage: int, toPage: int }),
      },
    }),
  },
});

const strs = { type: "array", items: str };
const repairSchema = obj({
  quizzes: {
    type: "array",
    items: obj({ conceptIndex: int, quiz: { type: "array", items: obj({ prompt: str, choices: strs, answerIndex: int, quote: str, explanation: str }) } }),
  },
});
/** One flat object for every activity kind: simpler for structured output than a union. */
const activitySchema = obj({
  kind: { type: "string", enum: ["cards", "chain", "worked", "steps", "scenario"] },
  cards: { type: "array", items: obj({ term: str, meaning: str, example: str }) },
  links: { type: "array", items: obj({ cause: str, effect: str }) },
  problem: str,
  steps: strs,
  result: str,
  situation: str,
  question: str,
  options: { type: "array", items: obj({ text: str, correct: { type: "boolean" }, feedback: str }) },
});

const lessonsSchema = obj({
  lessons: {
    type: "array",
    items: obj({
      conceptIndex: int,
      bigIdea: str,
      activity: activitySchema,
      keyPoints: strs,
      explanation: str,
      evidence: strs,
      quiz: { type: "array", items: obj({ prompt: str, choices: strs, answerIndex: int, quote: str, explanation: str }) },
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
          quote: clean(c.quote, 600) || undefined,
          type: (CONCEPT_TYPES as string[]).includes(c.type) ? (c.type as ConceptType) : "definition",
          pages: pageRange(c.fromPage, c.toPage, pageCount),
        }))
        .filter((c) => c.title && c.summary),
    }))
    .filter((ch) => ch.title && ch.concepts.length > 0);
}

function normalizeLessons(raw: LessonsOut, chapter: DraftChapter, input: AnalysisInput): DraftLesson[] {
  return chapter.concepts.map((concept, index) => {
    const found = raw.lessons?.find((l) => l.conceptIndex === index);
    const quiz: DraftQuestion[] = (found?.quiz ?? [])
      .map((q) => ({
        prompt: clean(q.prompt, 300),
        choices: (q.choices ?? []).map((c) => clean(c, 160)).filter(Boolean).slice(0, 4),
        answerIndex: Number(q.answerIndex),
        explanation: clean(q.explanation, 300),
        evidence: q.quote ? { quote: clean(q.quote, 600), pages: concept.pages } : undefined,
      }))
      .filter((q) => q.prompt && q.choices.length >= 2 && Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.choices.length)
      .slice(0, QUESTIONS_PER_LESSON + 1);
    if (!found || quiz.length === 0) throw new Error(`The AI returned no valid lesson for "${concept.title}"`);

    const bigIdea = compact(clean(found.bigIdea, 200) || concept.summary, 18);
    const expected = ACTIVITY_FOR_TYPE[concept.type];
    // The activity must be the kind that fits the concept; otherwise rebuild it from the PDF text.
    let activity = parseActivity(found.activity, expected);
    if (!activity) {
      const sentences = input.pages.slice(concept.pages.from - 1, concept.pages.to).flatMap((page) => splitSentences(bodyText(page)));
      const related = chapter.concepts.filter((c) => c !== concept).map((c) => ({ title: c.title, bigIdea: compact(c.summary, 15) }));
      activity =
        activityFromText(concept.type, { title: concept.title, bigIdea }, sentences, related, input.language) ??
        cardsActivity({ title: concept.title, bigIdea }, sentences, related);
    }

    return {
      activityKind: suggestedActivity(concept.type, undefined),
      bigIdea,
      activity,
      keyPoints: (found.keyPoints ?? [])
        .map((k) => clean(k, 160))
        .filter((k) => k && !similar(k, bigIdea))
        .slice(0, 3),
      explanation: clean(found.explanation, 2000) || concept.summary,
      quiz,
      evidence: [concept.quote, ...(found.evidence ?? [])]
        .map((e) => clean(e, 600))
        .filter(Boolean)
        .map((quote) => ({ quote, pages: chapter.pages })),
    };
  });
}

/** Validates the model's activity for the expected kind. null → unusable. */
function parseActivity(raw: RawActivity | undefined, expected: LessonActivityKind): LessonActivity | null {
  if (!raw || raw.kind !== expected) return null;
  const text = (v: unknown, max = 200) => clean(v, max);
  switch (expected) {
    case "cards": {
      const cards = (raw.cards ?? [])
        .map((c) => ({ term: text(c.term, 80), meaning: text(c.meaning), example: text(c.example) }))
        .filter((c) => c.term && c.meaning)
        .map(({ example, ...c }) => (example ? { ...c, example } : c))
        .slice(0, 4);
      return cards.length >= 1 ? { kind: "cards", cards } : null;
    }
    case "chain": {
      const links = (raw.links ?? []).map((l) => ({ cause: text(l.cause), effect: text(l.effect) })).filter((l) => l.cause && l.effect).slice(0, 4);
      return links.length >= 1 ? { kind: "chain", links } : null;
    }
    case "worked": {
      const steps = (raw.steps ?? []).map((st) => text(st)).filter(Boolean).slice(0, 5);
      const problem = text(raw.problem, 300);
      const result = text(raw.result);
      return problem && result && steps.length >= 1 ? { kind: "worked", problem, steps, result } : null;
    }
    case "steps": {
      const steps = (raw.steps ?? []).map((st) => text(st)).filter(Boolean).slice(0, 7);
      return steps.length >= 3 ? { kind: "steps", steps, orderable: true } : null;
    }
    case "scenario": {
      const options = (raw.options ?? [])
        .map((o) => ({ text: text(o.text, 160), correct: o.correct === true, feedback: text(o.feedback, 240) }))
        .filter((o) => o.text)
        .slice(0, 4);
      const situation = text(raw.situation, 400);
      const question = text(raw.question);
      return situation && question && options.length >= 2 && options.filter((o) => o.correct).length === 1
        ? { kind: "scenario", situation, question, options }
        : null;
    }
  }
}

function escapeAttr(s: string) {
  return s.replace(/[<>"&]/g, " ");
}
