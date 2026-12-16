import "server-only";
import type { PageRange } from "@/types/domain";

/* Text helpers for the offline analyzer: sentences, terms, titles, similarity (EN / FR / AR). */

export type Sentence = { text: string; page: number };

/** Splits on sentence ends followed by a capital, digit, quote or a non-Latin letter (not "e.g. x", "9.8"). */
export function splitSentences(text: string, page: number): Sentence[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?؟])\s+(?=[\p{Lu}\p{Lo}\d«"“(])/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3)
    .map((t) => ({ text: t, page }));
}

export const words = (s: string) => s.split(/\s+/).filter(Boolean);

const STOP = new Set(
  "the and for with that this these those from into are was were has have had its their which when where while than then also only such can may not but all any each one our your you they them who what how why les des une est sont dans pour par sur avec que qui dont leur leurs ces cette ont aux du de la le un en au ou et il elle ils elles son ses sa nous vous plus pas ne se ce si on lorsque quand هو هي في من على الى إلى عن مع التي الذي ان أن او أو كل بين اذا إذا ما لا ثم قد هذا هذه ذلك تلك".split(" "),
);

export const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Content words (first 6 letters, so "cells" ≈ "cell", "pièces" ≈ "pièce"). */
export const contentWords = (s: string) =>
  normalize(s)
    .split(" ")
    .flatMap((w) => w.split("'"))
    .filter((w) => w.length >= 3 && !STOP.has(w))
    .map((w) => w.slice(0, 6));

/** Share of a's content words found in b. */
export function overlap(a: string, b: string) {
  const wa = contentWords(a);
  if (wa.length === 0) return 0;
  const wb = new Set(contentWords(b));
  return wa.filter((w) => wb.has(w)).length / wa.length;
}

export const similar = (a: string, b: string) => overlap(a, b) > 0.8 && overlap(b, a) > 0.8;

export const pageRange = (pages: number[]): PageRange => ({ from: Math.min(...pages), to: Math.max(...pages) });

/** At most `max` words; a complete sentence is never cut (returns null instead). */
export function fits(sentence: string, max: number) {
  return words(sentence).length <= max ? sentence : null;
}

/* ----------------------------------------------------------------- titles */

const HEADING_PREFIX = /^(?:(?:chapter|chapitre|unit|unité|part|partie|module|lesson|leçon|section|الفصل|الوحدة|الباب|الدرس)\s*[0-9IVX٠-٩]*\s*[:.\-–—]?\s*)/iu;
const NUMBER_PREFIX = /^(\d{1,2}(\.\d{1,2}){0,3}|[IVX]{1,4})[.)]?\s+/;

/** "Chapter 1 The Cell" → "The Cell", "1.2 Prokaryotes" → "Prokaryotes". */
export function headingTitle(text: string) {
  const t = text.replace(HEADING_PREFIX, "").replace(NUMBER_PREFIX, "").trim();
  return capitalize(t || text.trim());
}

export const capitalize = (t: string) => (t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t);

/* ------------------------------------------------------------------ terms */

const DETERMINER = /^(?:(?:the|a|an|this|le|la|les|un|une|des|ce|cette)\s+|l['’]\s*)/i;
const BAD_START = /^(?:it|this|these|those|they|there|its|their|such|each|both|where|which|what|who|whose|how|whereas|while|although|because|since|for|from|near|in|on|at|by|with|as|if|when|il|elle|ils|elles|ce|cela|ceci|on|celui|celle|où|dont|car|comme|puisque|quand|si|هذا|هذه|ذلك|تلك|هو|هي|حيث|عندما|لأن|كما|إذا)(?![\p{L}])/iu;
const GENERIC_HEAD = /^(?:object|thing|element|item|part|objet|chose|élément|partie|شيء|عنصر)s?(?![\p{L}])/iu;
const CONDITION = /^(?:when|if|whenever|lorsque|quand|si|lorsqu['’]|عندما|إذا|اذا)(?![\p{L}])[^,]{0,90},\s*/iu;
const APPOSITIVE = /,\s*(?:noté|notée|notés|denoted|written|called|appelée?|symbolisée?|ويرمز له)\s+[^,]+,?/i;

const COPULA = [
  // "L'événement contraire de A, noté Ā, est …" — a notation marks a definition, whatever follows.
  /^(.{2,60}?),\s*(?:noté|notée|notés|notées|denoted|written|called|appelée?)\s+[^,]{1,12},\s*(?:est|sont|is|are)\s+/iu,
  // "Chloroplasts are organelles found…": a plural noun predicate, no article.
  /^(.{2,70}?)\s+are\s+(?!(?:only|not|also|very|more|less|often|usually|always|found|made|called|used|pulled|known|composed)(?![\p{L}]))(\p{L}{3,}s)(?![\p{L}])/iu,
  /^(.{2,70}?)\s+(?:is|are)\s+(?:defined as\s+|called\s+|known as\s+)?(?:a|an|the|one)\s+(?!example\b|type of\b)/i,
  /^(.{2,70}?)\s+(?:is defined as|refers to|means|is called)\s+/i,
  /^(.{2,70}?)\s+(?:est|sont)\s+(?:appelée?s?\s+|définie?s?\s+comme\s+)?(?:un|une|le|la|les|l['’]|des|ce|cette)\s*(?!exemple\b)/i,
  /^(.{2,70}?)\s+(?:désigne|se définit comme|correspond à)\s+/i,
  /^(.{2,60}?)\s+(?:هو|هي|هم|يعرف بأنه|تعرف بأنها)\s+/,
];
/** "Active transport moves substances…": only trusted at the start of a paragraph. */
const VERB_DEF = [
  /^(.{2,40}?)\s+(?:moves|measures|describes|produces|converts|transports|stores|controls|consists of|contains|represents|carries|links|is responsible for|is in charge of|manages|handles|studies|organizes|organises|ensures|covers|includes|groups|recruits|transforms)\s+/i,
  /^(.{2,40}?)\s+(?:mesure|décrit|représente|contient|transforme|transporte|relie|est chargée? de|gère|assure|regroupe|recrute|étudie|organise|englobe|comprend|rassemble)\s+/i,
  /^(.{2,40}?)\s+(?:يقيس|يصف|ينقل|يمثل|يحول|يدير|يضم|تدير|تضم)\s+/,
];
/** "Two events A and B are independent if…" → "Independent events" / "Événements indépendants". */
const ADJ_DEF = [
  { re: /^(?:two\s+|the\s+)?(.{2,40}?)\s+(?:are|is)\s+(\p{L}+)\s+(?:if|when)\b/iu, adjFirst: true },
  { re: /^(?:deux\s+|les\s+|des\s+)?(.{2,40}?)\s+(?:sont|est)\s+(\p{L}+)\s+(?:si|lorsque|quand|lorsqu)\b/iu, adjFirst: false },
];

export type Term = { title: string; kind: "copula" | "verb" | "adjective" };

function cleanSubject(raw: string) {
  return raw
    .replace(APPOSITIVE, "")
    .replace(DETERMINER, "")
    .replace(/\s+(?:[A-Z]|[A-Z]\s+(?:and|et|و)\s+[A-Z])$/u, "") // trailing variables: "événement A", "A et B"
    .replace(/\s+(?:de|du|des|d['’]|of|for)$/iu, "") // "contraire de (A)" → "contraire"
    .trim();
}

export function validTitle(t: string) {
  const w = words(t);
  return (
    w.length >= 1 && w.length <= 5 && t.length >= 3 &&
    !/[\d,;:()?!=]/.test(t) &&
    !/(?:^|\s)\p{Ll}(?:\s|$)/u.test(t) && // a lone variable ("where u", "height h")
    !BAD_START.test(t) && !GENERIC_HEAD.test(t) &&
    /\p{L}{3}/u.test(t)
  );
}

/** The term a sentence defines, or null. `paragraphStart` allows verb-based definitions. */
export function definedTerm(sentence: string, paragraphStart: boolean): Term | null {
  const s = sentence.replace(CONDITION, "");
  for (const { re, adjFirst } of ADJ_DEF) {
    const m = s.match(re);
    if (m && !/[,(]/.test(m[1])) {
      const noun = cleanSubject(m[1]).replace(/^(?:two|deux)\s+/i, "").replace(/\s+(?:[A-Z]\s+(?:and|et)\s+[A-Z])$/, "").trim();
      const title = adjFirst ? `${m[2]} ${noun}` : `${noun} ${m[2]}`;
      if (validTitle(title) && words(noun).length <= 2) return { title: capitalize(title), kind: "adjective" };
    }
  }
  for (const re of COPULA) {
    const m = s.match(re);
    if (m) {
      const t = cleanSubject(m[1]);
      if (validTitle(t)) return { title: capitalize(t), kind: "copula" };
    }
  }
  // Verb-based definitions: at a paragraph start, or with a definite-article subject anywhere
  // ("La fonction commerciale est chargée de…", "The OSI model describes…").
  if (paragraphStart || /^(?:the|le|la|les|l['’])\s*\p{L}/iu.test(s))
    for (const re of VERB_DEF) {
      const m = s.match(re);
      if (m) {
        const t = cleanSubject(m[1]);
        if (validTitle(t)) return { title: capitalize(t), kind: "verb" };
      }
    }
  return null;
}

/** "the probability of an event A is:" followed by a formula → "Probability of an event". */
export function formulaTerm(sentence: string): string | null {
  const m = sentence.replace(CONDITION, "").match(/^(.{2,60}?)\s+(?:est|is|are|sont|vaut|equals|يساوي|تساوي|هو|هي)\s*[:：]$/u);
  if (!m) return null;
  const t = cleanSubject(m[1]);
  return validTitle(t) ? capitalize(t) : null;
}

/** "To build a circuit, …" / "Pour …" / "لبناء دارة بسيطة نتبع…" → the purpose, as a title. */
export function procedureTitle(sentence: string): string | null {
  const m =
    sentence.match(/^(?:to|in order to)\s+([^,:]{3,50})[,:]/i) ??
    sentence.match(/^pour\s+([^,:]{3,50})[,:]/i) ??
    sentence.match(/^ل(\S{2,}(?:\s+\S+){0,3}?)\s+(?:نتبع|يجب|نقوم)/);
  if (!m) return null;
  const t = m[1].trim();
  return words(t).length <= 6 ? capitalize(t) : null;
}

/* ----------------------------------------------------------------- language */

/** Whole-word alternatives, Unicode-aware (JS `\b` doesn't know "é" or Arabic letters). */
const wordRe = (alts: string, flags = "iu") => new RegExp(`(?<![\\p{L}])(?:${alts})(?![\\p{L}])`, flags);

export const STEP_CUE = wordRe("steps?|phases?|stages?|in (?:this|the following) order|first|then|next|finally|procedure|algorithm|étapes?|dans cet ordre|d['’]abord|ensuite|puis|enfin|procédure|algorithme|الخطوات|مراحل|خطوة|ثم|أولا|أخيرا");
export const CAUSE_CUE = wordRe("because|causes?|leads? to|results? in|as a result|therefore|so that|increases?|decreases?|depends on|proportional|entraîne(?:nt)?|provoque(?:nt)?|donc|augmente(?:nt)?|diminue(?:nt)?|dépend|proportionnel(?:le)?|baisse|monte|يؤدي|يسبب|يزداد|يزيد|ينقص|يتناسب|بسبب|تتناسب|يتوقف", "giu");
export const FORMULA_CUE = wordRe("formula|equation|calculate|compute|formule|équation|calculer|calcul|احسب|معادلة|قانون");
export const EXAMPLE_HEAD = /^(?:\d{1,2}(?:\.\d{1,2})*\s+)?(?:worked\s+)?(?:example|exemple|exercice résolu|application|cas pratique|مثال)(?![\p{L}])/iu;
export const PRACTICE_HEAD = /^(?:exercises?|exercices?|problems?|problèmes|practice|travaux dirigés|questions|تمارين|تمرين|أسئلة)(?![\p{L}])/iu;
export const SOLUTIONS_HEAD = /^(?:solutions?|corrigés?|corrections?|answers?|réponses|الحلول|الإجابات|الاجابات)(?![\p{L}])/iu;
