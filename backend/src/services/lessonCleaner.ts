import {
  ACTIVITY_FOR_TYPE,
  type ActivityKind,
  type AiActivity,
  type AiLessonPlan,
  type CleanPlan,
  type LessonActivity,
  type LessonContent,
  type PageRange,
} from "../types/lesson";

// Cleans Gemini's answer before we save it (rules adapted from the frontend team's
// analysisSpec.ts): page numbers are kept inside the PDF, an activity must be the kind
// that fits the concept type, and the PDF passage is shown ONLY if we really find
// Gemini's quote in the PDF text (so "See it in your PDF" never shows invented text).

const clean = (s: string | undefined, max = 200) => (s ?? "").trim().slice(0, max);

export function cleanPlan(plan: AiLessonPlan, pages: string[]): CleanPlan {
  const pageCount = pages.length;
  return {
    chapters: plan.chapters.map((chapter) => ({
      title: clean(chapter.title, 120),
      pages: pageRange(chapter.fromPage, chapter.toPage, pageCount),
      concepts: chapter.concepts.map((concept) => {
        const pagesOfConcept = pageRange(concept.fromPage, concept.toPage, pageCount);
        const bigIdea = clean(concept.bigIdea, 200) || clean(concept.summary, 200);
        const lesson: LessonContent = {
          bigIdea,
          activity: parseActivity(concept.activity, ACTIVITY_FOR_TYPE[concept.type]),
          keyPoints: concept.keyPoints
            .map((k) => clean(k, 160))
            .filter((k) => k && norm(k) !== norm(bigIdea))
            .slice(0, 3),
          explanation: clean(concept.explanation, 2000) || concept.summary,
          source: findSource(concept.quote, pages, pagesOfConcept),
        };
        return {
          title: clean(concept.title, 120),
          summary: clean(concept.summary, 600),
          type: concept.type,
          pages: pagesOfConcept,
          lesson,
          quiz: concept.quiz,
        };
      }),
    })),
  };
}

// 1-based page range inside the PDF. null when Gemini gave no usable page.
function pageRange(from: number, to: number, pageCount: number): PageRange | null {
  if (pageCount === 0 || !(from >= 1)) return null;
  const f = Math.min(from, pageCount);
  const t = Math.min(Math.max(f, to || f), pageCount);
  return { from: f, to: t };
}

// The activity must match the kind for the concept type, with enough items. Otherwise null.
function parseActivity(raw: AiActivity, expected: ActivityKind): LessonActivity | null {
  if (!raw || raw.kind !== expected) return null;
  switch (expected) {
    case "cards": {
      const cards = (raw.cards ?? [])
        .map((c) => ({ term: clean(c.term, 80), meaning: clean(c.meaning), example: clean(c.example) }))
        .filter((c) => c.term && c.meaning)
        .map(({ example, ...c }) => (example ? { ...c, example } : c))
        .slice(0, 4);
      return cards.length >= 1 ? { kind: "cards", cards } : null;
    }
    case "chain": {
      const links = (raw.links ?? [])
        .map((l) => ({ cause: clean(l.cause), effect: clean(l.effect) }))
        .filter((l) => l.cause && l.effect)
        .slice(0, 4);
      return links.length >= 1 ? { kind: "chain", links } : null;
    }
    case "worked": {
      const steps = (raw.steps ?? []).map((s) => clean(s)).filter(Boolean).slice(0, 5);
      const problem = clean(raw.problem, 300);
      const result = clean(raw.result);
      return problem && result && steps.length >= 1 ? { kind: "worked", problem, steps, result } : null;
    }
    case "steps": {
      const steps = (raw.steps ?? []).map((s) => clean(s)).filter(Boolean).slice(0, 7);
      return steps.length >= 3 ? { kind: "steps", steps, orderable: true } : null;
    }
    case "scenario": {
      const options = (raw.options ?? [])
        .map((o) => ({ text: clean(o.text, 160), correct: o.correct === true, feedback: clean(o.feedback, 240) }))
        .filter((o) => o.text)
        .slice(0, 4);
      const situation = clean(raw.situation, 400);
      const question = clean(raw.question);
      const oneRight = options.filter((o) => o.correct).length === 1;
      return situation && question && options.length >= 2 && oneRight ? { kind: "scenario", situation, question, options } : null;
    }
  }
}

// Text compared without case, accents marks, punctuation or extra spaces.
function norm(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // Arabic short vowels and tatweel
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Look for the quote on the concept's pages first, then anywhere in the PDF.
function findSource(quote: string, pages: string[], near: PageRange | null): LessonContent["source"] {
  const wanted = norm(quote);
  if (wanted.length < 15) return null;
  const order = pages.map((_, i) => i + 1);
  if (near) order.sort((a, b) => Number(!(a >= near.from && a <= near.to)) - Number(!(b >= near.from && b <= near.to)));
  for (const page of order) {
    if (norm(pages[page - 1]).includes(wanted)) {
      return { pages: { from: page, to: page }, excerpt: clean(quote, 600) };
    }
  }
  return null;
}
