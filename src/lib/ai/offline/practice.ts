import "server-only";
import type { PdfBlock } from "@/lib/pdf/types";
import type { PageRange } from "@/types/domain";
import type { Practice } from "./outline";
import { pageRange, splitSentences, type Sentence } from "./text";

/*
 * WORKED EXAMPLES and EXERCISES, taken verbatim from the PDF.
 *   example  → problem, solution steps, result        (becomes a "worked" activity)
 *   exercise → statement + its answer from the solutions (becomes a graded quiz question)
 */

export type Example = { problem: string; steps: string[]; result: string; pages: PageRange; text: string };
export type Exercise = {
  n: string;
  statement: string;
  answer: string | null;
  /** The solution entry exactly as printed ("Exercice 1 : 1/6."): the evidence for the answer. */
  answerQuote: string | null;
  pages: PageRange;
};

const SOLUTION_MARK = /^(?:solution|réponse|correction|answer|الحل|الجواب)\s*[:：]\s*/iu;
const STEP_MARK = /^(?:step|étape|etape|الخطوة)\s*\d+\s*[:：.]/iu;
const RESULT_MARK = /^(?:answer|réponse|result|résultat|donc|so|therefore|thus|الجواب|إذن|اذن)(?![\p{L}])[\s:：,]*/iu;
const EXERCISE_MARK = /(?:^|\s)(?:exercise|exercice|problem|problème|question|تمرين|سؤال)\s*(\d{1,2})\s*[.:：)]/giu;

const blockSentences = (blocks: PdfBlock[]): Sentence[] =>
  blocks.flatMap((b) => (b.kind === "list" ? (b.items ?? []).map((t) => ({ text: t, page: b.page })) : splitSentences(b.text, b.page)));

/** A worked example: statement, then "Solution:"/"Step n:" lines, then "Answer:"/"Donc …". */
export function parseExample(blocks: PdfBlock[]): Example | null {
  const sentences = blockSentences(blocks);
  if (sentences.length < 2) return null;
  const solutionAt = sentences.findIndex((s) => SOLUTION_MARK.test(s.text) || STEP_MARK.test(s.text));
  let problem: Sentence[];
  let solution: Sentence[];
  if (solutionAt > 0) {
    problem = sentences.slice(0, solutionAt);
    solution = sentences.slice(solutionAt).map((s) => ({ ...s, text: s.text.replace(SOLUTION_MARK, "") }));
  } else {
    // No marker: the statement is the first sentence, the rest solves it.
    problem = sentences.slice(0, 1);
    solution = sentences.slice(1);
  }
  if (solution.length === 0) return null;
  // Result: an explicit "Answer:"/"Donc" sentence, else the last sentence of the solution.
  let resultIdx = solution.findIndex((s) => RESULT_MARK.test(s.text));
  if (resultIdx === -1) resultIdx = solution.length - 1;
  let result = solution[resultIdx].text;
  const steps = solution.filter((_, i) => i !== resultIdx).map((s) => s.text);
  // "…, donc P(x) = 1/4." → the clause after "donc" is the result, the part before a step.
  const split = result.match(/^(.{8,}?),\s+(?:donc|so|therefore|thus|إذن)\s+(.+)$/iu);
  if (split && steps.length === 0) {
    steps.push(split[1]);
    result = split[2];
  }
  if (!/[\d=]/.test(result) && steps.length === 0) return null;
  return {
    problem: problem.map((s) => s.text).join(" "),
    steps,
    result: result.replace(RESULT_MARK, "").replace(/[.。]$/, ""),
    pages: pageRange(blocks.map((b) => b.page)),
    text: sentences.map((s) => s.text).join(" "),
  };
}

/** Exercises of a practice section, each with its answer from the solutions part when present. */
export function parseExercises(practice: Practice): Exercise[] {
  const split = (blocks: PdfBlock[]) => {
    const out: Array<{ n: string; text: string; raw: string; page: number }> = [];
    for (const b of blocks) {
      const marks = [...b.text.matchAll(EXERCISE_MARK)];
      marks.forEach((m, i) => {
        const start = (m.index ?? 0) + m[0].length;
        const end = i + 1 < marks.length ? marks[i + 1].index : b.text.length;
        out.push({ n: m[1], text: b.text.slice(start, end).trim(), raw: b.text.slice(m.index ?? 0, end).trim(), page: b.page });
      });
    }
    return out;
  };
  const answers = new Map(split(practice.solutions).map((a) => [a.n, a]));
  return split(practice.exercises).map((e) => {
    const a = answers.get(e.n);
    return {
      n: e.n,
      statement: e.text,
      answer: a ? a.text.replace(/[.。]\s*$/, "").trim() : null,
      answerQuote: a ? a.raw : null,
      pages: pageRange(a ? [e.page, a.page] : [e.page]),
    };
  });
}

/** The value a choice shows: "3/10 = 0,3" → "3/10", "1/6 × 1/2 = 1/12" → "1/12", "30 V" → "30 V". */
export function answerValue(answer: string) {
  const parts = answer.split(/\s*=\s*/);
  const first = parts[0].trim();
  if (/^[\d٠-٩]+(?:[.,][\d٠-٩]+)?(?:\s*\/\s*[\d٠-٩]+)?(?:\s*\p{L}{1,3}|\s*[ΩΩ%°])?$/u.test(first)) return first;
  return parts[parts.length - 1].trim();
}
