import "server-only";
import type { LearningLanguage, PageRange } from "@/types/domain";
import type { DraftQuestion } from "../types";
import { isNumericColumn, type OConcept } from "./concepts";
import { answerValue } from "./practice";
import { contentWords, normalize, overlap, similar, words } from "./text";

/*
 * QUIZ (offline): questions that can only have ONE right answer, each with the verbatim passage
 * that proves it. Wrong options are always things the course says about OTHER concepts (or other
 * values), never a true statement about the concept being asked about.
 */

const T: Record<LearningLanguage, {
  describes: (c: string) => string;
  which: string;
  next: (c: string, step: string) => string;
  effect: (cause: string) => string;
  cell: (row: string, col: string) => string;
  from: (pages: string) => string;
}> = {
  en: {
    describes: (c) => `Which statement describes “${c}”?`,
    which: "Which concept is described here?",
    next: (c, step) => `In “${c}”, which step comes right after:\n“${step}”`,
    effect: (cause) => `According to your course, what follows from:\n“${cause}”`,
    cell: (row, col) => `In the table of your course, what is “${col}” for “${row}”?`,
    from: (p) => `Your course says (p. ${p}):`,
  },
  fr: {
    describes: (c) => `Quelle affirmation décrit « ${c} » ?`,
    which: "Quel concept est décrit ici ?",
    next: (c, step) => `Dans « ${c} », quelle étape vient juste après :\n« ${step} »`,
    effect: (cause) => `D’après votre cours, quelle est la suite de :\n« ${cause} »`,
    cell: (row, col) => `Dans le tableau de votre cours, que vaut « ${col} » pour « ${row} » ?`,
    from: (p) => `Votre cours indique (p. ${p}) :`,
  },
  ar: {
    describes: (c) => `أي عبارة تصف «${c}»؟`,
    which: "أي مفهوم يصفه هذا المقطع؟",
    next: (c, step) => `في «${c}»، ما الخطوة التي تأتي مباشرة بعد:\n«${step}»`,
    effect: (cause) => `حسب درسك، ما الذي يترتب على:\n«${cause}»`,
    cell: (row, col) => `في جدول درسك، ما قيمة «${col}» بالنسبة إلى «${row}»؟`,
    from: (p) => `يقول درسك (ص. ${p}):`,
  },
};

export type GroundedQuestion = DraftQuestion & { evidence: { pages: PageRange; quote: string } };

const pagesLabel = (p: PageRange) => (p.from === p.to ? `${p.from}` : `${p.from}–${p.to}`);
const MAX_CHOICE_WORDS = 40;

function hash(text: string) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function question(prompt: string, correct: string, wrong: string[], evidence: { pages: PageRange; quote: string }, t: (typeof T)[LearningLanguage], kind: DraftQuestion["kind"] = "statement"): GroundedQuestion | null {
  const distinct: string[] = [];
  for (const w of wrong) if (!similar(w, correct) && normalize(w) !== normalize(correct) && !distinct.some((d) => normalize(d) === normalize(w))) distinct.push(w);
  const choices = [correct, ...distinct.slice(0, 3)];
  if (choices.length < 3) return null;
  const offset = hash(prompt + correct) % choices.length;
  const rotated = [...choices.slice(offset), ...choices.slice(0, offset)];
  return {
    prompt,
    choices: rotated,
    answerIndex: rotated.indexOf(correct),
    explanation: `${t.from(pagesLabel(evidence.pages))} “${evidence.quote}”`,
    evidence,
    kind,
  };
}

/** Values with the same shape as `answer` (fraction / number+unit / "word (X)") found in the course. */
function valuePool(answer: string, all: OConcept[]): string[] {
  const value = answerValue(answer);
  const pool = new Set<string>();
  for (const c of all) {
    for (const e of c.exercises) if (e.answer) pool.add(answerValue(e.answer));
    for (const e of c.examples) pool.add(answerValue(e.result));
  }
  const text = all.flatMap((c) => [...c.passage.map((s) => s.text), ...c.examples.map((e) => e.text)]).join(" ");
  // Plain numbers stated in the course (e.g. a given value) are classic wrong answers.
  if (/^[\d.,]+$/.test(value)) for (const m of text.matchAll(/(?<![\d.,/])\d+(?:[.,]\d+)?(?![\d.,/])/g)) pool.add(m[0]);
  const unit = value.match(/^[\d.,/\s]+\s*(\p{L}{1,3}|[Ω%°])$/u)?.[1];
  if (unit) for (const m of text.matchAll(new RegExp(`\\d+(?:[.,]\\d+)?\\s*${unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "gu"))) pool.add(m[0]);
  const named = value.match(/^(\S+)\s*\(([^)]{1,3})\)$/u);
  if (named) for (const m of text.matchAll(/(\S+)\s*\(([^)\s]{1,3})\)/gu)) if (m[2] !== named[2]) pool.add(`${m[1].replace(/^(?:بوحدة|ب|بال)/, "")} (${m[2]})`);
  const shape = (v: string) => (/^\d+\s*\/\s*\d+$/.test(v) ? "fraction" : /^[\d.,]+$/.test(v) ? "number" : unit ? `unit:${unit}` : named ? "named" : "other");
  return [...pool].filter((v) => v && normalize(v) !== normalize(value) && shape(v) === shape(value) && words(v).length <= 6);
}

export function buildQuiz(c: OConcept, chapter: OConcept[], all: OConcept[], lang: LearningLanguage): GroundedQuestion[] {
  const t = T[lang];
  const titleWords = new Set(contentWords(c.title));
  const ev = c.quote ?? c.summary;
  const passageText = c.passage.map((s) => s.text).join(" ");
  const others = [...chapter.filter((o) => o !== c), ...all.filter((o) => o !== c && !chapter.includes(o))];
  const groups: Record<"describe" | "which" | "order" | "cause" | "table" | "exercise" | "example", GroundedQuestion[]> = { describe: [], which: [], order: [], cause: [], table: [], exercise: [], example: [] };
  let group: keyof typeof groups = "describe";
  const push = (q: GroundedQuestion | null) => q && groups[group].push(q);

  // 1. Which statement describes this concept? Wrong options never mention it.
  group = "describe";
  if (words(c.summary.text).length <= MAX_CHOICE_WORDS) {
    const wrong = others
      .map((o) => o.summary.text)
      .filter((s) => words(s).length <= MAX_CHOICE_WORDS && !contentWords(s).some((w) => titleWords.has(w)) && overlap(s, passageText) < 0.5);
    push(question(t.describes(c.title), c.summary.text, wrong, { pages: { from: ev.page, to: ev.page }, quote: ev.text }, t));
  }

  // 2. Which concept is described here? (the term masked)
  group = "which";
  const masked = c.summary.text.replace(new RegExp(`(?<![\\p{L}])${c.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "giu"), "___");
  if (masked !== c.summary.text) {
    const wrong = others.map((o) => o.title).filter((o) => !normalize(c.summary.text).includes(normalize(o)) && !similar(o, c.title));
    push(question(`${t.which}\n“${masked}”`, c.title, wrong, { pages: { from: ev.page, to: ev.page }, quote: ev.text }, t, "term"));
  }

  // 3. Ordering: which step comes right after step k?
  group = "order";
  if (c.steps && c.steps.length >= 4) {
    const k = hash(c.title) % (c.steps.length - 2);
    const wrong = c.steps.filter((_, i) => i !== k && i !== k + 1);
    push(question(t.next(c.title, c.steps[k]), c.steps[k + 1], wrong, { pages: c.pages, quote: c.steps.map((s, i) => `${i + 1}. ${s}`).join(" ") }, t, "order"));
  }

  // 4. Cause → effect.
  group = "cause";
  for (const link of c.causes.slice(0, 1)) {
    const wrong = all.flatMap((o) => o.causes).filter((l) => l !== link && !similar(l.effect, link.effect)).map((l) => l.effect);
    push(question(t.effect(link.cause), link.effect, wrong, { pages: { from: link.sentence.page, to: link.sentence.page }, quote: link.sentence.text }, t, "cause"));
  }

  // 5. A cell of the concept's table (values in a column are distinct → one answer).
  group = "table";
  for (const table of c.tables.slice(0, 1)) {
    const [header, ...rows] = table.rows;
    if (rows.length < 3 || header.length < 2) continue;
    const r = rows[hash(c.title) % rows.length];
    const j = 1 + (hash(c.title + "col") % (header.length - 1));
    const rowLabel = isNumericColumn(table.rows, 0) ? `${header[0]} = ${r[0]}` : r[0];
    const wrong = rows.map((x) => x[j]).filter((v) => v && v !== r[j]);
    push(question(t.cell(rowLabel, header[j]), r[j], wrong, { pages: { from: table.page, to: table.page }, quote: r.join(" | ") }, t, "value"));
  }

  // 6. The PDF's own exercises (and short worked-example results), answer from the PDF.
  group = "exercise";
  for (const ex of c.exercises) {
    if (!ex.answer) continue;
    push(question(ex.statement, answerValue(ex.answer), valuePool(ex.answer, all), { pages: ex.pages, quote: ex.answerQuote ?? ex.answer }, t, "value"));
  }
  group = "example";
  for (const ex of c.examples) {
    const value = answerValue(ex.result);
    if (words(value).length > 4) continue;
    push(question(ex.problem, value, valuePool(ex.result, all), { pages: ex.pages, quote: ex.result }, t, "value"));
  }
  // Exercises first (the PDF's own practice), then the concept itself, then the rest.
  return [...groups.describe, ...groups.exercise, ...groups.order, ...groups.cause, ...groups.table, ...groups.which, ...groups.example].slice(0, 6);
}
