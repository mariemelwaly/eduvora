import "server-only";
import type { PdfDocument } from "@/lib/pdf/types";

/*
 * SUPPORT RULES: is a piece of text backed by the PDF?
 *   verbatim-level: its words, their order and every number/formula appear in the PDF text
 *   paraphrase:     a verified verbatim QUOTE covers most of its words and every number/formula
 * Text is compared after normalization: Unicode (NFKC), superscripts kept apart ("4²" ≠ "42"),
 * Arabic letter variants and Arabic-Indic digits, decimal commas, dashes and quotes.
 */

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-", ⁿ: "n" };
const SUB: Record<string, string> = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9" };

export function norm(s: string) {
  return s
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+/g, (m) => "^" + [...m].map((c) => SUP[c]).join(""))
    .replace(/[₀-₉]+/g, (m) => "_" + [...m].map((c) => SUB[c]).join(""))
    .replace(/\^\(([^()]*)\)/g, "^$1")
    .normalize("NFKC")
    .replace(/⁄/g, "/")
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[−–—]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/[’‘`]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/…/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export const compact = (s: string) => norm(s).replace(/[\s()"]/g, "");

const STOP = new Set(
  "the and for with that this these those from into are was were has have had its their there which when where while than then also only such can may not but all any each one two our your you they them his her who whom whose what how why les des une est sont dans pour par sur avec que qui quoi dont leur leurs ces cette ont été être aux du de la le un en au ou et il elle ils elles son ses sa nous vous plus pas ne se ce si on lorsque quand quel quelle quels quelles هو هي في من على الى إلى عن مع التي الذي ان أن او أو كل بين اذا إذا ما لا ثم قد هذا هذه ذلك تلك".split(" "),
);
export const words = (s: string) =>
  (norm(s).match(/\p{L}[\p{L}\p{M}]*/gu) ?? [])
    .flatMap((w) => w.split("'"))
    .filter((w) => w.length >= 3 && !STOP.has(w))
    .map((w) => w.slice(0, 6));
export const numbers = (s: string) => norm(s).match(/\d+(?:\.\d+)?(?:\^\d+)?/g) ?? [];

/** Each number with its neighbours ("at 2", "2 m"): a number must keep its context to count. */
function numberContexts(s: string) {
  const tokens = norm(s).match(/\d+(?:\.\d+)?(?:\^\d+)?|\p{L}+|[=+\-*/]/gu) ?? [];
  const out: Array<{ n: string; around: string[] }> = [];
  tokens.forEach((t, i) => {
    if (!/^\d/.test(t)) return;
    const around = [tokens[i - 1] && `${tokens[i - 1]} ${t}`, tokens[i + 1] && `${t} ${tokens[i + 1]}`].filter(Boolean) as string[];
    out.push({ n: t, around });
  });
  return out;
}
const contextSet = (s: string) => new Set(numberContexts(s).flatMap((c) => c.around));

/** "x = …" pieces of a text (normalized, compacted), so restated formulas must exist in the PDF as written. */
export function formulas(s: string): string[] {
  const out: string[] = [];
  for (const m of norm(s).matchAll(/[\p{L}\p{M}\d()^_√.,/+\-*\s]{0,30}[=≈][\p{L}\p{M}\d()^_√.,/+\-*\s=≈]{1,60}/gu)) {
    // Keep only the formula: drop leading words ("average velocity is v = …" → "v = …").
    const piece = compact(m[0].replace(/^.*?(?=(?:[\p{L}\p{M}\d()^_]{1,8}\s*)?[=≈])/u, "")).replace(/[.,;]+$/, "");
    if (/[=≈]./.test(piece) && piece.length >= 3) out.push(piece);
  }
  return out;
}

export type Scope = {
  text: string;
  compact: string;
  words: Set<string>;
  bigrams: Set<string>;
  numbers: Set<string>;
  /** "word number" / "number word" pairs. */
  numberPairs: Set<string>;
  tableRows: string[];
};

export function scopeOf(text: string): Scope {
  const ws = words(text);
  return {
    text: norm(text),
    compact: compact(text),
    words: new Set(ws),
    bigrams: new Set(ws.slice(1).map((w, i) => `${ws[i]} ${w}`)),
    numbers: new Set(numbers(text)),
    numberPairs: contextSet(text),
    tableRows: text.split("\n").filter((l) => l.includes("|")).map(norm),
  };
}

export type Verdict = { ok: true } | { ok: false; why: string };

/** Verbatim-level support: words (≥ 80 %), word order, every number and formula. */
export function supported(statement: string, scope: Scope): Verdict {
  // A reading of a table ("Row : cell · Row : cell"): each pair must sit in one table row.
  const pairs = statement.split(" · ").map((p) => p.split(" : "));
  if (pairs.length >= 2 && pairs.every((p) => p.length === 2)) {
    const bad = pairs.find(([k, v]) => !scope.tableRows.some((r) => r.includes(norm(k)) && r.includes(norm(v))));
    return bad ? { ok: false, why: `table pair not in one row: ${bad.join(" : ")}` } : { ok: true };
  }
  const numberProblem = checkNumbers(statement, scope);
  if (numberProblem) return { ok: false, why: numberProblem };
  const missingFormula = formulas(statement).find((f) => !scope.compact.includes(f));
  if (missingFormula) return { ok: false, why: `formula "${missingFormula}" is not in the PDF` };
  const ws = words(statement);
  if (ws.length === 0) return scope.compact.includes(compact(statement)) ? { ok: true } : { ok: false, why: "not found as written" };
  const coverage = ws.filter((w) => scope.words.has(w)).length / ws.length;
  if (coverage < 0.8) return { ok: false, why: `${Math.round(coverage * 100)}% of its words are in the PDF` };
  const bigrams = ws.slice(1).map((w, i) => `${ws[i]} ${w}`);
  const broken = bigrams.filter((b) => !scope.bigrams.has(b)).length;
  if (bigrams.length >= 2 && (broken >= 2 || broken / bigrams.length > 0.2)) return { ok: false, why: "its wording is not in the PDF" };
  return { ok: true };
}

/** Every number must be in the scope AND keep one of its neighbours ("at 2", "2 m"). */
function checkNumbers(statement: string, scope: Scope): string | null {
  for (const { n, around } of numberContexts(statement)) {
    if (!scope.numbers.has(n)) return `number ${n} is not in the PDF`;
    if (around.length && !around.some((a) => scope.numberPairs.has(a))) return `number ${n} is not used that way in the PDF`;
  }
  return null;
}

/**
 * Paraphrase support by a verified quote: every number (in context) and formula of the statement
 * is in the quote; words may be rephrased, but only short connecting words (≤ 25 %, at most 1 for
 * short statements). A content word the quote doesn't have (6+ letters: "proteins", "glucose") is
 * a new fact, never a paraphrase: rejected, whether it is borrowed from elsewhere or invented.
 */
export function backedByQuote(statement: string, quote: string): Verdict {
  const q = scopeOf(quote);
  const numberProblem = checkNumbers(statement, q);
  if (numberProblem) return { ok: false, why: numberProblem.replace("the PDF", "the quoted passage") };
  const missingFormula = formulas(statement).find((f) => !q.compact.includes(f));
  if (missingFormula) return { ok: false, why: `formula "${missingFormula}" is not in the quoted passage` };
  const raw = (norm(statement).match(/\p{L}[\p{L}\p{M}]*/gu) ?? []).flatMap((w) => w.split("'")).filter((w) => w.length >= 3 && !STOP.has(w));
  if (raw.length === 0) return q.compact.includes(compact(statement)) ? { ok: true } : { ok: false, why: "not in the quoted passage" };
  const missing = raw.filter((w) => !q.words.has(w.slice(0, 6)));
  const newFact = missing.find((w) => w.length >= 6);
  if (newFact) return { ok: false, why: `"${newFact}" is not in the quoted passage` };
  if (missing.length > Math.max(1, Math.floor(raw.length * 0.25))) return { ok: false, why: `too much of it is not in the quoted passage` };
  return { ok: true };
}

/**
 * A short answer must be what the evidence gives:
 *   numeric ("1/6", "13 m/s"): one of the results of the evidence's "=" chain or the value after ":"
 *     ("v = 5 + 2 × 4 = 13 m/s" accepts "13 m/s", not "5"; "Exercice 2 : 3/10 = 0,3" accepts "3/10")
 *   words ("Ecosystem", "الأوم (Ω)"): a whole word sequence of the evidence.
 */
export function shortAnswerIn(answer: string, quote: string): boolean {
  const a = norm(answer).replace(/[.;]+$/, "");
  if (!a) return false;
  const q = norm(quote).replace(/[.;]+$/, "");
  if (/\d/.test(a) && q.includes("|")) return q.split("|").some((cell) => compact(cell) === compact(a));
  if (/\d/.test(a) && (q.includes("=") || q.includes(":"))) {
    const afterColon = q.includes(":") ? q.slice(q.lastIndexOf(":") + 1) : q;
    const parts = afterColon.split("=").map((p) => p.trim());
    const values = q.includes(":") && !q.slice(q.lastIndexOf(":") + 1).includes("=") ? parts : parts.slice(1);
    if (q.includes(":") && parts.length > 1) values.unshift(parts[0]);
    const key = compact(a);
    return values.some((v) => compact(v) === key || compact(v).endsWith(key) && !/[\d./]/.test(compact(v).slice(-key.length - 1, -key.length)));
  }
  const escaped = a.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\d])${escaped}(?![\\p{L}\\d])`, "u").test(q);
}

/* ----------------------------------------------------------------- index */

export type DocIndex = { pages: Array<{ page: number; scope: Scope }>; all: Scope };

export function indexDocument(doc: PdfDocument): DocIndex {
  const pages = doc.pages.filter((p) => p.status === "text").map((p) => ({ page: p.page, scope: scopeOf(p.text) }));
  return { pages, all: scopeOf(doc.pages.map((p) => p.text).join("\n")) };
}

export function rangeScope(index: DocIndex, from: number, to: number): Scope {
  return scopeOf(index.pages.filter((p) => p.page >= from && p.page <= to).map((p) => p.scope.text).join("\n"));
}

/** Pages where a statement is supported (verbatim-level), best first: exact text, then any. */
export function locate(statement: string, index: DocIndex): number[] {
  const c = compact(statement);
  const exact = index.pages.filter((p) => c.length > 8 && p.scope.compact.includes(c)).map((p) => p.page);
  if (exact.length) return exact;
  return index.pages.filter((p) => supported(statement, p.scope).ok).map((p) => p.page);
}

/** Is a quote really in the PDF? Returns the pages it was found on (verbatim, or nearly). */
export function findQuote(quote: string, index: DocIndex): number[] {
  const c = compact(quote);
  if (c.length < 6) return [];
  const exact = index.pages.filter((p) => p.scope.compact.includes(c)).map((p) => p.page);
  if (exact.length) return exact;
  // Nearly verbatim (a quote across a line break, a dropped comma): strict word/order support.
  return index.pages.filter((p) => supported(quote, p.scope).ok).map((p) => p.page);
}
