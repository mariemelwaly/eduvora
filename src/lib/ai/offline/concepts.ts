import "server-only";
import type { PdfBlock } from "@/lib/pdf/types";
import type { ConceptType, LessonActivity, PageRange } from "@/types/domain";
import type { OutlineChapter } from "./outline";
import { parseExample, type Example, type Exercise } from "./practice";
import {
  CAUSE_CUE,
  FORMULA_CUE,
  capitalize,
  contentWords,
  STEP_CUE,
  definedTerm,
  fits,
  formulaTerm,
  normalize,
  overlap,
  pageRange,
  procedureTitle,
  similar,
  splitSentences,
  words,
  type Sentence,
} from "./text";

/*
 * CONCEPTS: each chapter's text → concepts, every one built only from its own passage.
 *   - a titled section is one concept (its heading is the title)
 *   - untitled text is split where a new term is defined ("X is a…", "X est la…", "X هو…",
 *     "A and B are independent if…"), or where a paragraph introduces a list of steps
 *   - a concept's passage ends where the next one starts: nothing leaks between concepts or chapters
 */

type Item =
  | { kind: "sentence"; text: string; page: number; paragraphStart: boolean }
  | { kind: "list"; items: string[]; page: number }
  | { kind: "formula"; text: string; page: number }
  | { kind: "table"; rows: string[][]; text: string; page: number };

type Unit = { title: string; items: Item[]; examples: Example[]; fromHeading: boolean };

export type OConcept = {
  title: string;
  summary: Sentence;
  /** Verbatim evidence for the summary when the summary itself is a paraphrase (AI analysis). */
  quote?: Sentence;
  type: ConceptType;
  pages: PageRange;
  /** Verbatim sentences of the concept, in order (examples excluded). */
  passage: Sentence[];
  definitions: Array<{ term: string; sentence: Sentence }>;
  /** Ordered steps (a list the text presents as a sequence). */
  steps: string[] | null;
  listItems: string[];
  formulas: Array<{ text: string; intro: string | null; page: number }>;
  causes: Array<{ cause: string; effect: string; sentence: Sentence }>;
  /** Tables of the passage: rows of cells, first row = header. */
  tables: Array<{ rows: string[][]; page: number }>;
  examples: Example[];
  exercises: Exercise[];
};
export type OChapter = { title: string; pages: PageRange; concepts: OConcept[] };

function toItems(blocks: PdfBlock[]): Item[] {
  const items: Item[] = [];
  for (const b of blocks) {
    if (b.kind === "list") items.push({ kind: "list", items: b.items ?? [], page: b.page });
    else if (b.kind === "formula") items.push({ kind: "formula", text: b.text, page: b.page });
    else if (b.kind === "table") items.push({ kind: "table", rows: b.rows ?? [], text: b.text, page: b.page });
    else if (b.kind === "paragraph") splitSentences(b.text, b.page).forEach((s, i) => items.push({ kind: "sentence", text: s.text, page: s.page, paragraphStart: i === 0 }));
  }
  return items;
}

/** Splits untitled text into units at each newly defined term or procedure introduction. */
function splitIntro(items: Item[], chapterTitle: string): Unit[] {
  const units: Unit[] = [];
  items.forEach((item, i) => {
    let title: string | null = null;
    if (item.kind === "sentence") {
      const next = items[i + 1];
      const proc = /[:：]$/.test(item.text) && next?.kind === "list" ? procedureTitle(item.text) : null;
      const byFormula = !proc && next?.kind === "formula" ? formulaTerm(item.text) : null;
      const term = proc || byFormula ? null : definedTerm(item.text, item.paragraphStart);
      title = proc ?? byFormula ?? term?.title ?? null;
      const cur = units[units.length - 1];
      if (title && cur && (similar(title, cur.title) || normalize(cur.title).includes(normalize(title)))) title = null;
    }
    if (title) units.push({ title, items: [item], examples: [], fromHeading: false });
    else if (units.length) units[units.length - 1].items.push(item);
    else units.push({ title: chapterTitle, items: [item], examples: [], fromHeading: true });
  });
  return units;
}

/* ------------------------------------------------------------ classification */

function classify(u: Unit, summary: Sentence, steps: string[] | null, formulas: number): ConceptType {
  const text = u.items.map((i) => (i.kind === "list" ? i.items.join(" ") : i.text)).join(" ");
  // Cause/effect wording counts fully in the defining paragraph, half elsewhere.
  const at = u.items.findIndex((i) => i.kind === "sentence" && i.text === summary.text);
  let start = at;
  while (start > 0 && !(u.items[start].kind === "sentence" && (u.items[start] as { paragraphStart: boolean }).paragraphStart)) start--;
  let end = at + 1;
  while (end < u.items.length && !(u.items[end].kind === "sentence" && (u.items[end] as { paragraphStart: boolean }).paragraphStart)) end++;
  const inPara = at >= 0 ? u.items.slice(Math.max(0, start), end).map((i) => ("text" in i ? i.text : "")).join(" ") : "";
  const cues = (text.match(CAUSE_CUE) ?? []).length;
  const cuesInPara = (inPara.match(CAUSE_CUE) ?? []).length;
  const score: Record<ConceptType, number> = { definition: 0, relationship: 0, procedure: 0, calculation: 0, application: 0 };
  if (definedTerm(summary.text, true)) score.definition += 1.5;
  else score.definition += 1;
  if (steps) score.procedure += 4;
  else if (u.items.some((i) => i.kind === "list")) score.procedure += 1;
  score.calculation += Math.min(4, formulas * 2) + (FORMULA_CUE.test(text) ? 1 : 0) + (u.examples.some((e) => /\d/.test(e.result)) ? 1 : 0);
  score.relationship += cuesInPara + (cues - cuesInPara) * 0.5;
  if (/(?<![\p{L}])(?:in practice|used (?:in|for)|application|en pratique|utilisée? (?:dans|pour)|تطبيق)(?![\p{L}])/iu.test(text)) score.application += 1.5;
  const order: ConceptType[] = ["definition", "relationship", "procedure", "calculation", "application"];
  return order.reduce((best, t) => (score[t] > score[best] ? t : best), "definition");
}

/* ---------------------------------------------------------------- concepts */

function toConcept(u: Unit): OConcept | null {
  const sentences: Sentence[] = u.items.filter((i) => i.kind === "sentence").map((i) => ({ text: i.text, page: i.page }));
  const lists = u.items.filter((i): i is Extract<Item, { kind: "list" }> => i.kind === "list");
  const formulaItems = u.items.filter((i): i is Extract<Item, { kind: "formula" }> => i.kind === "formula");
  if (sentences.length === 0 && formulaItems.length === 0) return null;

  const definitions = u.items
    .filter((i): i is Extract<Item, { kind: "sentence" }> => i.kind === "sentence")
    .map((i) => ({ term: definedTerm(i.text, i.paragraphStart)?.title ?? null, sentence: { text: i.text, page: i.page } }))
    .filter((d): d is { term: string; sentence: Sentence } => d.term !== null);
  const own = definitions.find((d) => similar(d.term, u.title) || overlap(u.title, d.term) >= 0.5);
  let summary = own?.sentence ?? (u.fromHeading ? definitions[0]?.sentence : undefined) ?? sentences.find((s) => words(s.text).length >= 5) ?? sentences[0] ?? { text: formulaItems[0].text, page: formulaItems[0].page };
  // "…the probability of an event A is:" + the formula that follows → one statement.
  const after = u.items[u.items.findIndex((i) => i.kind === "sentence" && i.text === summary.text) + 1];
  if (/[:：]$/.test(summary.text) && after?.kind === "formula" && after.page === summary.page) summary = { text: `${summary.text} ${after.text}`, page: summary.page };

  // A list is a sequence when the text says so ("in this order", "steps", "ثم"…).
  const list = lists[0];
  const listIntro = list ? u.items[u.items.indexOf(list) - 1] : undefined;
  const sequence = list && list.items.length >= 3 && (STEP_CUE.test(listIntro && "text" in listIntro ? listIntro.text : "") || list.items.some((t) => STEP_CUE.test(t)));
  const steps = sequence ? list.items : null;

  const formulas = formulaItems.map((f) => {
    const before = u.items[u.items.indexOf(f) - 1];
    return { text: f.text, intro: before?.kind === "sentence" && /[:：]$/.test(before.text) ? before.text : null, page: f.page };
  });
  const causes = sentences.flatMap((s) => {
    // The first cue with something before it ("X يزيد Y مما يؤدي إلى Z" → cut at "مما يؤدي").
    const m = [...s.text.matchAll(CAUSE_CUE)].find((x) => (x.index ?? 0) >= 4);
    if (!m || m.index === undefined) return [];
    const cause = s.text.slice(0, m.index).replace(/[,:;]\s*$/, "").trim();
    const effect = s.text.slice(m.index).replace(/[.!?؟]$/, "").replace(/^(?:as a result|donc|therefore)[,\s]+/i, "").trim();
    return words(cause).length >= 2 && words(effect).length >= 2 ? [{ cause, effect, sentence: s }] : [];
  });

  const pages = pageRange(u.items.map((i) => i.page));
  return {
    title: u.title,
    summary,
    type: classify(u, summary, steps, formulas.length),
    pages,
    passage: sentences,
    definitions,
    steps,
    listItems: lists.flatMap((l) => l.items),
    formulas,
    causes,
    tables: u.items.filter((i): i is Extract<Item, { kind: "table" }> => i.kind === "table").map((t) => ({ rows: t.rows, page: t.page })),
    examples: u.examples,
    exercises: [],
  };
}

/**
 * Example/exercise ↔ concept affinity: shared words weighted by how rare they are among the
 * candidate concepts ("probabilité" is everywhere in a probability course), plus shared
 * operator patterns ("1 −", "×").
 */
export function affinity(text: string, c: Pick<OConcept, "title" | "passage" | "formulas" | "examples">, among: Array<Pick<OConcept, "title" | "passage" | "formulas" | "examples">> = [c]) {
  const bodyOf = (o: typeof c) => [o.title, ...o.passage.map((s) => s.text), ...o.formulas.map((f) => f.text), ...o.examples.map((e) => e.text)].join(" ");
  const body = new Set(contentWords(bodyOf(c)));
  const df = new Map<string, number>();
  for (const o of among) for (const w of new Set(contentWords(bodyOf(o)))) df.set(w, (df.get(w) ?? 0) + 1);
  const ws = contentWords(text);
  const weight = (w: string) => Math.log(1 + among.length / (df.get(w) ?? 1));
  const total = ws.reduce((n, w) => n + weight(w), 0) || 1;
  const shared = ws.filter((w) => body.has(w)).reduce((n, w) => n + weight(w), 0) / total;
  const ops = (t: string) => new Set(t.match(/\d\s*[−\-+×÷/]|[−\-+×÷/]\s*\d|[×÷√]/g)?.map((x) => x.replace(/\s+/g, "")) ?? []);
  const sharedOps = [...ops(text)].filter((o) => ops(bodyOf(c)).has(o)).length;
  return shared + sharedOps * 0.2;
}

export function chapterConcepts(ch: OutlineChapter): OChapter | null {
  const units: Unit[] = [];
  const pending: Example[] = [];
  for (const section of ch.sections) {
    if (section.kind === "example") {
      const ex = parseExample(section.blocks);
      if (ex) {
        // Attach to the concept it is about; by default the one just before it.
        const prev = units[units.length - 1];
        if (prev) prev.examples.push(ex);
        else pending.push(ex);
      }
      continue;
    }
    const items = toItems(section.blocks);
    // Concept titles drop a leading article ("Les parties prenantes" → "Parties prenantes"), like definition titles.
    if (section.title) units.push({ title: capitalize(section.title.replace(/^(?:(?:the|a|an|le|la|les|un|une|des)\s+|l['’]\s*)/i, "")), items, examples: [], fromHeading: true });
    else units.push(...splitIntro(items, ch.title));
  }
  if (units.length === 0) return null;
  units[0].examples.unshift(...pending);

  // Merge duplicate titles.
  const merged: Unit[] = [];
  for (const u of units) {
    const same = merged.find((m) => normalize(m.title) === normalize(u.title));
    if (same) {
      same.items.push(...u.items);
      same.examples.push(...u.examples);
    } else merged.push(u);
  }
  const concepts = merged.map(toConcept).filter((c): c is OConcept => c !== null);

  // Re-home examples that clearly belong to another concept of the chapter.
  for (const c of concepts)
    for (const ex of [...c.examples]) {
      const best = concepts.reduce((b, o) => (affinity(ex.text, o, concepts) > affinity(ex.text, b, concepts) ? o : b), c);
      if (best !== c && affinity(ex.text, best, concepts) - affinity(ex.text, c, concepts) > 0.15) {
        c.examples.splice(c.examples.indexOf(ex), 1);
        best.examples.push(ex);
      }
    }
  for (const c of concepts) if (c.examples.length && c.type === "definition" && c.formulas.length) c.type = "calculation";
  if (concepts.length === 0) return null;
  return { title: ch.title, pages: pageRange(concepts.flatMap((c) => [c.pages.from, c.pages.to, ...c.examples.flatMap((e) => [e.pages.from, e.pages.to])])), concepts };
}

/* ---------------------------------------------------------------- activities */

const MAX_CARD_WORDS = 32;

/** The activity that fits the concept, built only from its own verbatim text. null = none honest. */
export function conceptActivity(c: OConcept, neighbours: OConcept[]): LessonActivity | null {
  const example = c.examples.find((e) => e.result);
  if (example && (c.type === "calculation" || c.type === "procedure" || c.type === "application"))
    return { kind: "worked", problem: example.problem, steps: example.steps, result: example.result };
  switch (c.type) {
    case "procedure":
      if (c.steps) return { kind: "steps", steps: c.steps, orderable: true };
      break;
    case "relationship":
      if (c.causes.length) return { kind: "chain", links: c.causes.slice(0, 4).map(({ cause, effect }) => ({ cause, effect })) };
      break;
    case "calculation": {
      const cards = c.formulas.map((f) => ({ term: f.text, meaning: f.intro ?? c.summary.text })).filter((k) => fits(k.meaning, MAX_CARD_WORDS));
      if (cards.length) return { kind: "cards", cards: cards.slice(0, 4) };
      break;
    }
  }
  if (example) return { kind: "worked", problem: example.problem, steps: example.steps, result: example.result };
  // A comparison table ("Criterion | A | B"): one card per compared item, its cells as the meaning.
  const table = c.tables.find((t) => t.rows.length >= 3 && t.rows[0].length >= 3 && !isNumericColumn(t.rows, 0));
  if (table && c.definitions.length < 2) {
    const [header, ...rows] = table.rows;
    return {
      kind: "cards",
      cards: header.slice(1, 5).map((h, j) => ({ term: h, meaning: rows.map((r) => `${r[0]} : ${r[j + 1]}`).join(" · ") })),
    };
  }
  // Definitions: the terms this passage defines; else this concept and its neighbours.
  const own = c.definitions.filter((d) => fits(d.sentence.text, MAX_CARD_WORDS));
  const cards =
    own.length >= 2
      ? own.map((d) => ({ term: d.term, meaning: d.sentence.text }))
      : [
          { term: c.title, meaning: c.summary.text },
          ...neighbours.filter((n) => fits(n.summary.text, MAX_CARD_WORDS)).slice(0, 2).map((n) => ({ term: n.title, meaning: n.summary.text })),
        ].filter((k) => fits(k.meaning, MAX_CARD_WORDS));
  return cards.length ? { kind: "cards", cards: cards.slice(0, 4) } : null;
}

export const isNumericColumn = (rows: string[][], col: number) =>
  rows.slice(1).filter((r) => /^[\d.,\s%/−-]+$/.test(r[col] ?? "")).length >= (rows.length - 1) * 0.7;
