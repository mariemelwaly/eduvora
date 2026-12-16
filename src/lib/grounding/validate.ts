import "server-only";
import type { PdfDocument } from "@/lib/pdf/types";
import type { AnalysisResult, DraftLesson, DraftQuestion, Evidence } from "@/lib/ai/types";
import type { ConceptVerification, GroundingSummary, LearningLanguage, LessonActivity, PageRange } from "@/types/domain";
import {
  backedByQuote,
  compact,
  findQuote,
  indexDocument,
  locate,
  norm,
  numbers,
  rangeScope,
  scopeOf,
  shortAnswerIn,
  supported,
  words,
  type DocIndex,
  type Scope,
  type Verdict,
} from "./support";

/*
 * GROUNDING: the single gate between any analyzer (offline or Gemini) and the learner.
 * Every concept, statement, activity item and quiz question is checked against the PDF:
 *   verified  → kept (page references corrected when they pointed to the wrong page)
 *   rejected  → removed and counted (with the reason, for logs and the evaluation)
 *   unverified concept → its generated content is replaced by its verbatim PDF passage + pages
 */

export type Rejection = { concept: string; field: string; text: string; why: string };
export type Grounded = {
  result: AnalysisResult;
  verification: ConceptVerification[][];
  /** Items removed per concept (lessons[c][k]). */
  removed: number[][];
  summary: GroundingSummary;
  rejections: Rejection[];
};

const FROM: Record<LearningLanguage, (p: string) => string> = {
  en: (p) => `Your course says (p. ${p}):`,
  fr: (p) => `Votre cours indique (p. ${p}) :`,
  ar: (p) => `يقول درسك (ص. ${p}):`,
};
const label = (p: PageRange) => (p.from === p.to ? `${p.from}` : `${p.from}–${p.to}`);
const range = (pages: number[]): PageRange => ({ from: Math.min(...pages), to: Math.max(...pages) });
const sentencesOf = (s: string) => s.split(/(?<=[.!?؟])\s+/).map((x) => x.trim()).filter((x) => x.length > 2);

export function groundResult(result: AnalysisResult, doc: PdfDocument, language: LearningLanguage): Grounded {
  const index = indexDocument(doc);
  const rejections: Rejection[] = [];
  const counts = { sv: 0, sr: 0, qv: 0, qr: 0, pages: 0, unverified: 0 };
  const verification: ConceptVerification[][] = [];
  const removed: number[][] = [];

  const chapters = result.chapters.map((ch, c) => {
    verification[c] = [];
    removed[c] = [];
    const chapterScope = rangeScope(index, ch.pages.from, ch.pages.to);
    const concepts = ch.concepts.map((concept, k) => {
      const lesson = result.lessons[c][k];
      let lost = 0;
      const reject = (field: string, text: string, v: Verdict) => {
        lost++;
        counts.sr++;
        rejections.push({ concept: concept.title, field, text, why: v.ok ? "" : v.why });
      };

      // Page reference: where is the concept's defining sentence really?
      const located = locate(concept.summary, index);
      let pages = concept.pages;
      if (located.length && !located.some((p) => p >= pages.from && p <= pages.to)) {
        pages = range(located.filter((p) => Math.abs(p - located[0]) <= 2));
        counts.pages++;
      }
      const conceptScope = rangeScope(index, pages.from, pages.to);
      const quotes = verifiedQuotes(lesson, index);
      const check = (text: string): Verdict => {
        const a = supported(text, conceptScope);
        if (a.ok) return a;
        if (supported(text, chapterScope).ok) return { ok: true };
        for (const q of quotes) if (backedByQuote(text, q.quote).ok) return { ok: true };
        return a;
      };
      const keep = (field: string, text: string | undefined) => {
        if (!text) return false;
        const v = check(text);
        if (v.ok) counts.sv++;
        else reject(field, text, v);
        return v.ok;
      };

      // A concept whose very title is nowhere in the PDF is an invention: removed (and counted).
      const titleWords = words(concept.title);
      const titleInPdf = titleWords.length === 0 || titleWords.every((w) => index.all.words.has(w)) || index.all.compact.includes(compact(concept.title));
      if (!titleInPdf && !located.length) {
        counts.sr++;
        rejections.push({ concept: concept.title, field: "concept", text: concept.summary, why: "the concept is not in the PDF" });
        return null;
      }
      // Concept summary: unverifiable → the concept shows only its PDF passage.
      if (!located.length && !check(concept.summary).ok) {
        counts.unverified++;
        counts.sr++;
        rejections.push({ concept: concept.title, field: "summary", text: concept.summary, why: "not found in the PDF" });
        verification[c][k] = "unverified";
        const passage = quotes[0]?.quote ?? firstSentences(rangeScopeText(doc, pages));
        result.lessons[c][k] = unverifiedLesson(lesson, passage, pages);
        removed[c][k] = 1;
        return { ...concept, pages, summary: sentencesOf(passage)[0] ?? passage };
      }
      counts.sv++;

      const bigIdea = keep("bigIdea", lesson.bigIdea) ? lesson.bigIdea : concept.summary;
      const keyPoints = lesson.keyPoints.filter((p) => keep("keyPoint", p));
      const explanation = sentencesOf(lesson.explanation)
        .filter((s) => keep("explanation", s))
        .join(" ");
      const activity = lesson.activity ? groundActivity(lesson.activity, keep) : null;
      if (lesson.activity && !activity) lost++;

      const quiz: DraftQuestion[] = [];
      for (const q of lesson.quiz) {
        const v = checkQuestion(q, { title: concept.title, conceptScope, index, language });
        if (v.ok) {
          counts.qv++;
          quiz.push(v.question);
        } else {
          counts.qr++;
          lost++;
          rejections.push({ concept: concept.title, field: "quiz", text: q.prompt, why: v.why });
        }
      }

      const source = lesson.source && findQuote(lesson.source.quote, index).length ? lesson.source : quotes[0];
      result.lessons[c][k] = { ...lesson, bigIdea, keyPoints, explanation, activity: activity ?? lesson.activity, quiz, source };
      if (!activity) result.lessons[c][k].activity = null as unknown as LessonActivity;
      verification[c][k] = lost > 0 ? "partial" : "verified";
      removed[c][k] = lost;
      return { ...concept, pages };
    });
    // Drop invented concepts, keeping lessons/verification aligned.
    const keep = concepts.map((x) => x !== null);
    result.lessons[c] = result.lessons[c].filter((_, k) => keep[k]);
    verification[c] = verification[c].filter((_, k) => keep[k]);
    removed[c] = removed[c].filter((_, k) => keep[k]);
    return { ...ch, concepts: concepts.filter((x): x is NonNullable<typeof x> => x !== null) };
  });
  const kept = chapters.map((ch, c) => ({ ch, c })).filter(({ ch }) => ch.concepts.length > 0);
  const lessonsKept = kept.map(({ c }) => result.lessons[c]);
  const verificationKept = kept.map(({ c }) => verification[c]);
  const removedKept = kept.map(({ c }) => removed[c]);

  return {
    result: { ...result, chapters: kept.map(({ ch }) => ch), lessons: lessonsKept },
    verification: verificationKept,
    removed: removedKept,
    rejections,
    summary: {
      statements: { verified: counts.sv, rejected: counts.sr },
      questions: { verified: counts.qv, rejected: counts.qr },
      pageRefsCorrected: counts.pages,
      unverifiedConcepts: counts.unverified,
      unreadablePages: doc.pages.filter((p) => p.status === "scanned" || p.status === "unreadable").map((p) => p.page),
      figurePages: doc.pages.filter((p) => p.figures > 0).map((p) => p.page),
    },
  };
}

/* ------------------------------------------------------------- evidence */

function verifiedQuotes(lesson: DraftLesson, index: DocIndex): Evidence[] {
  const out: Evidence[] = [];
  for (const e of [lesson.source, ...(lesson.evidence ?? [])]) {
    if (!e?.quote) continue;
    const pages = findQuote(e.quote, index);
    if (pages.length) out.push({ quote: e.quote, pages: range(pages) });
  }
  return out;
}

function rangeScopeText(doc: PdfDocument, pages: PageRange) {
  return doc.pages.filter((p) => p.page >= pages.from && p.page <= pages.to && p.status === "text").map((p) => p.text).join("\n");
}
const firstSentences = (text: string) => sentencesOf(text.replace(/\n/g, " ")).slice(0, 3).join(" ").slice(0, 900);

/** An unverifiable concept keeps only its verbatim PDF passage (read it in the PDF, pages given). */
function unverifiedLesson(lesson: DraftLesson, passage: string, pages: PageRange): DraftLesson {
  return {
    ...lesson,
    bigIdea: sentencesOf(passage)[0] ?? passage,
    keyPoints: [],
    explanation: "",
    activity: null as unknown as LessonActivity,
    quiz: [],
    source: { pages, quote: passage },
  };
}

/* ------------------------------------------------------------- activity */

function groundActivity(a: LessonActivity, keep: (field: string, text: string | undefined) => boolean): LessonActivity | null {
  switch (a.kind) {
    case "cards": {
      const cards = a.cards
        .filter((card) => keep("card", card.meaning))
        .map((card) => (card.example && !keep("card example", card.example) ? { term: card.term, meaning: card.meaning } : card));
      return cards.length ? { ...a, cards } : null;
    }
    case "chain": {
      const links = a.links.filter((l) => keep("chain cause", l.cause) && keep("chain effect", l.effect));
      return links.length ? { ...a, links } : null;
    }
    case "steps":
      // Skipping a step would teach a wrong sequence: all steps must be supported.
      return a.steps.every((s) => keep("step", s)) && a.steps.length >= 2 ? a : null;
    case "worked":
      // Same for a worked example: problem, every step and the result.
      return [a.problem, ...a.steps, a.result].every((s) => keep("worked", s)) ? a : null;
    case "scenario":
      return keep("scenario", a.situation) && a.options.filter((o) => o.correct).length === 1 ? a : null;
  }
}

/* ----------------------------------------------------------------- quiz */

type QuestionContext = { title: string; conceptScope: Scope; index: DocIndex; language: LearningLanguage };

/** Last value of an "= …" chain in a passage ("1 − 0,3 = 0,7" → "0.7"). */
const finalValue = (quote: string) => {
  const parts = norm(quote).replace(/[.;]+$/, "").split("=");
  return parts.length > 1 ? compact(parts[parts.length - 1]) : null;
};

export function checkQuestion(q: DraftQuestion, ctx: QuestionContext): { ok: true; question: DraftQuestion } | { ok: false; why: string } {
  const choices = q.choices.map((c) => c.trim());
  if (choices.length < 2 || choices.length > 4) return { ok: false, why: "needs 2 to 4 choices" };
  if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= choices.length) return { ok: false, why: "no valid right answer" };
  const keys = choices.map(compact);
  if (new Set(keys).size !== keys.length) return { ok: false, why: "two choices are the same" };
  const missing = numbers(q.prompt).find((n) => !ctx.index.all.numbers.has(n));
  if (missing) return { ok: false, why: `the question uses ${missing}, which is not in the PDF` };

  // Evidence: a verbatim quote of the PDF.
  if (!q.evidence?.quote) return { ok: false, why: "no evidence quoted from the PDF" };
  const found = findQuote(q.evidence.quote, ctx.index);
  if (!found.length) return { ok: false, why: "its evidence is not in the PDF" };
  const quote = scopeOf(q.evidence.quote);

  const correct = choices[q.answerIndex];

  // Ordering: the right answer is the step that comes immediately after the given one in the evidence.
  if (q.kind === "order") {
    const steps = q.evidence.quote.split(/\s*\d{1,2}\.\s+/).map(compact).filter(Boolean);
    const asked = steps.findIndex((s) => compact(q.prompt).includes(s));
    if (asked < 0 || steps[asked + 1] !== compact(correct)) return { ok: false, why: "the right answer is not the next step in the PDF" };
    if (choices.some((w, i) => i !== q.answerIndex && !steps.includes(compact(w)))) return { ok: false, why: "an option is not a step of the PDF" };
    return { ok: true, question: { ...q, choices, evidence: { quote: q.evidence.quote, pages: range(found) } } };
  }

  // The right answer must be what the evidence says.
  const short = words(correct).length <= 3;
  const answerOk = short ? shortAnswerIn(correct, q.evidence.quote) : supported(correct, quote).ok || backedByQuote(correct, q.evidence.quote).ok;
  if (!answerOk) return { ok: false, why: `the right answer "${correct.slice(0, 60)}" is not in its evidence` };

  // Exactly one right answer: no wrong option may be what the evidence (or the concept) says.
  const titleWords = new Set(words(ctx.title));
  const final = finalValue(q.evidence.quote);
  const tokens = (t: string) => norm(t).split(" ").filter(Boolean).length;
  for (const [i, w] of choices.entries()) {
    if (i === q.answerIndex) continue;
    if (tokens(w) <= 3) {
      if (final && compact(w) === final && compact(correct) !== final) return { ok: false, why: `wrong option "${w}" is the result the evidence gives` };
      continue;
    }
    if (supported(w, quote).ok) return { ok: false, why: `wrong option is also stated by the evidence: "${w.slice(0, 60)}"` };
    // Also true of this concept (even rephrased)? Then the question has two right answers.
    if (words(w).some((x) => titleWords.has(x)) && (supported(w, ctx.conceptScope).ok || backedByQuote(w, ctx.conceptScope.text).ok))
      return { ok: false, why: `wrong option is also true of "${ctx.title}": "${w.slice(0, 60)}"` };
  }

  const pages = range(found);
  const explanationOk = q.explanation && (backedByQuote(q.explanation, q.evidence.quote).ok || supported(q.explanation, ctx.conceptScope).ok);
  return {
    ok: true,
    question: {
      ...q,
      choices,
      evidence: { quote: q.evidence.quote, pages },
      explanation: explanationOk ? q.explanation : `${FROM[ctx.language](label(pages))} “${q.evidence.quote}”`,
    },
  };
}
