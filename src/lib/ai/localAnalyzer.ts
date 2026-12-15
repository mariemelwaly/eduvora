import "server-only";
import { suggestedActivity } from "@/features/progress/suggestedActivity";
import type { ConceptType, LearningLanguage } from "@/types/domain";
import { activityFromText, cardsActivity, compact, isHeadingLine, similar } from "./textActivities";
import {
  MAX_CHAPTERS,
  MAX_CONCEPTS_PER_CHAPTER,
  type AnalysisInput,
  type AnalysisResult,
  type DraftChapter,
  type DraftConcept,
  type DraftLesson,
  type DraftQuestion,
  type OnStep,
} from "./types";

/*
 * OFFLINE FALLBACK ANALYZER — used when Gemini isn't configured or fails.
 * Pure text heuristics: headings → chapters, definitional sentences → concepts,
 * quizzes built only from sentences of the PDF itself (never invented facts).
 * Deterministic, instant, no network. Quality is lower than the AI analysis, and the UI says so.
 */

type Line = { text: string; page: number };

const CHAPTER_RE = /^(chapter|chapitre|unit|unité|part|partie|module|lesson|leçon|الفصل|الوحدة|الباب|الدرس)(?![\p{L}])/iu;
const NUMBERED_RE = /^(\d{1,2}(\.\d{1,2}){0,2}|[IVX]{1,4})[.)]?\s+\S/;

export async function analyzeLocally(input: AnalysisInput, onStep: OnStep): Promise<AnalysisResult> {
  const lines = toLines(input.pages);

  await onStep("identifying_chapters");
  const sections = findChapters(lines, input.pages.length);

  await onStep("analyzing_concepts");
  const isTitle = (l: Line, i: number, all: Line[]) => isHeadingLine(l.text, i === 0 || all[i - 1].page !== l.page);
  const body = (ls: Line[]) => ls.filter((l, i) => !isTitle(l, i, ls));
  const chapters: DraftChapter[] = sections
    .map((s) => ({ title: s.title, pages: s.pages, concepts: findConcepts(body(s.lines)) }))
    .filter((c) => c.concepts.length > 0);
  if (chapters.length === 0) throw new Error("local analyzer: no concepts found");

  await onStep("generating_activities");
  const all = chapters.flatMap((c) => c.concepts);
  const bodyLines = body(lines);
  const lessons = chapters.map((ch) =>
    ch.concepts.map((concept) => buildLesson(concept, ch.concepts, all, bodyLines, input.language)),
  );

  return { engine: "local", chapters, lessons };
}

/* ---------------------------------------------------------------- text */

function toLines(pages: string[]): Line[] {
  return pages.flatMap((text, i) =>
    text
      .split("\n")
      .map((t) => t.trim())
      .filter((t) => t.length > 1)
      .map((t) => ({ text: t, page: i + 1 })),
  );
}

function sentencesOf(lines: Line[]) {
  const out: Line[] = [];
  let buffer = "";
  let page = lines[0]?.page ?? 1;
  for (const line of lines) {
    // A short heading-like line between paragraphs is a title, not part of a sentence.
    if (!buffer && isHeading(line.text) && line.text.length < 70) continue;
    if (!buffer) page = line.page;
    buffer += (buffer ? " " : "") + line.text;
    const parts = buffer.split(/(?<=[.!?؟])\s+/);
    buffer = parts.pop() ?? "";
    for (const p of parts) out.push({ text: p.trim(), page });
  }
  if (buffer.trim()) out.push({ text: buffer.trim(), page });
  return out.filter((s) => s.text.length >= 30 && s.text.length <= 400 && /\p{L}{3}/u.test(s.text));
}

const isHeading = (t: string) =>
  t.length >= 3 && t.length <= 90 && !/[.,;:]$/.test(t) && /\p{L}/u.test(t) && t.split(/\s+/).length <= 12;

const cleanTitle = (t: string) =>
  t
    .replace(NUMBERED_RE.test(t) ? /^(\d{1,2}(\.\d{1,2}){0,2}|[IVX]{1,4})[.)]?\s+/ : /^$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);

/* ------------------------------------------------------------- chapters */

type Section = { title: string; pages: { from: number; to: number }; lines: Line[] };

function findChapters(lines: Line[], pageCount: number): Section[] {
  // 1. Explicit chapter headings ("Chapter 2 …"), else top-level numbered headings ("2 …", "II. …").
  let starts = lines
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => isHeading(l.text) && CHAPTER_RE.test(l.text));
  if (starts.length < 2) {
    starts = lines
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => isHeading(l.text) && /^(\d{1,2}|[IVX]{1,4})[.)]?\s+\p{L}/u.test(l.text));
  }
  // Running headers repeat the same heading on every page: keep its first occurrence only.
  starts = starts.filter((s, k) => starts.findIndex((o) => o.l.text === s.l.text) === k);

  if (starts.length >= 2 && starts.length <= MAX_CHAPTERS * 2) {
    const kept = starts.slice(0, MAX_CHAPTERS);
    return kept.map((s, k) => {
      const end = k + 1 < kept.length ? kept[k + 1].i : lines.length;
      const chunk = lines.slice(s.i, end);
      return {
        title: cleanTitle(s.l.text),
        pages: { from: s.l.page, to: Math.max(s.l.page, chunk[chunk.length - 1]?.page ?? s.l.page) },
        lines: chunk.slice(1),
      };
    });
  }

  // 2. No usable headings: split the pages into even parts, titled by their first heading-like line.
  const parts = Math.min(MAX_CHAPTERS, Math.max(1, Math.ceil(pageCount / 4)));
  const size = Math.ceil(pageCount / parts);
  const sections: Section[] = [];
  for (let k = 0; k < parts; k++) {
    const from = k * size + 1;
    const to = Math.min(pageCount, (k + 1) * size);
    const chunk = lines.filter((l) => l.page >= from && l.page <= to);
    if (chunk.length === 0) continue;
    const heading = chunk.find((l) => isHeading(l.text) && l.text.length >= 8);
    sections.push({ title: cleanTitle(heading?.text ?? chunk[0].text), pages: { from, to }, lines: chunk });
  }
  return sections;
}

/* ------------------------------------------------------------- concepts */

// Definitional patterns in EN / FR / AR.
const DEFINITION_RE =
  /^(.{3,60}?)\s+(is defined as|is called|refers to|is an?|are|is the|means|se définit comme|est appelée?|désigne|est une?|est le|est la|sont|هو|هي|يعرف|تعرف|يُعرَّف)\s+/i;

const TYPE_HINTS: Array<[ConceptType, RegExp]> = [
  ["calculation", /(=|formula|formule|calculate|calculer|equation|équation|compute|ratio|%|معادلة|حساب|O\()/i],
  ["procedure", /(step|étape|first|then|ensuite|puis|process|processus|algorithm|algorithme|procedure|procédure|خطوة|ثم|مراحل)/i],
  ["relationship", /(because|causes?|leads? to|increases?|decreases?|depends|entraîne|provoque|dépend|augmente|diminue|يؤدي|يزيد|ينقص|بسبب)/i],
  ["application", /(example|exemple|application|in practice|en pratique|use case|cas d'usage|مثال|تطبيق)/i],
];

function conceptType(text: string): ConceptType {
  return TYPE_HINTS.find(([, re]) => re.test(text))?.[0] ?? "definition";
}

function findConcepts(lines: Line[]): DraftConcept[] {
  const sentences = sentencesOf(lines);
  const concepts: DraftConcept[] = [];
  const seen = new Set<string>();

  const add = (title: string, summary: Line, extra: Line[], typeContext = "") => {
    const key = title.toLowerCase();
    if (seen.has(key) || title.length < 3 || concepts.length >= MAX_CONCEPTS_PER_CHAPTER) return;
    seen.add(key);
    const pages = [summary.page, ...extra.map((e) => e.page)];
    concepts.push({
      title: title.charAt(0).toUpperCase() + title.slice(1),
      summary: summary.text,
      type: conceptType([summary.text, ...extra.map((e) => e.text), typeContext].join(" ")),
      pages: { from: Math.min(...pages), to: Math.max(...pages) },
    });
  };

  // a) Sub-headings ("1.2 Binary search") with the first real sentence after them.
  lines.forEach((l, i) => {
    if (!isHeading(l.text) || !/^\d{1,2}\.\d{1,2}/.test(l.text)) return;
    const after = sentencesOf(lines.slice(i + 1, i + 12));
    if (after[0]) add(cleanTitle(l.text), after[0], after.slice(1, 3));
  });

  // b) Definitional sentences ("A stack is a …").
  for (const s of sentences) {
    const m = s.text.match(DEFINITION_RE);
    if (!m) continue;
    const subject = m[1].replace(/^(the|an|a|le|la|les|un|une|des)\s+|^l['’]/i, "").trim();
    const next = sentences[sentences.indexOf(s) + 1];
    if (subject.split(/\s+/).length <= 5 && !/[,;:()]/.test(subject)) add(subject, s, [], next?.text);
  }

  // c) Still too few: use the most informative sentences, titled by their first words.
  if (concepts.length < 2) {
    const ranked = [...sentences].sort((a, b) => b.text.length - a.text.length).slice(0, 3);
    for (const s of ranked) add(s.text.split(/\s+/).slice(0, 5).join(" ").replace(/[,:;]$/, ""), s, []);
  }
  return concepts;
}

/* -------------------------------------------------------------- lessons */

const T: Record<LearningLanguage, { describes: (c: string) => string; whichConcept: string; noneSentence: string; from: (p: string) => string; fill: string }> = {
  en: {
    describes: (c) => `Which statement about “${c}” comes from your course?`,
    whichConcept: "Which concept does this passage describe?",
    noneSentence: "None of these appears in the course.",
    from: (p) => `Your course says (p. ${p}):`,
    fill: "Which word completes this sentence from your course?",
  },
  fr: {
    describes: (c) => `Quelle affirmation sur « ${c} » vient de votre cours ?`,
    whichConcept: "Quel concept ce passage décrit-il ?",
    noneSentence: "Aucune de ces affirmations n’apparaît dans le cours.",
    from: (p) => `Votre cours indique (p. ${p}) :`,
    fill: "Quel mot complète cette phrase de votre cours ?",
  },
  ar: {
    describes: (c) => `أي عبارة عن «${c}» مأخوذة من درسك؟`,
    whichConcept: "أي مفهوم يصفه هذا المقطع؟",
    noneSentence: "لا شيء من هذه العبارات موجود في الدرس.",
    from: (p) => `يقول درسك (ص. ${p}):`,
    fill: "أي كلمة تكمل هذه الجملة من درسك؟",
  },
};

function buildLesson(
  concept: DraftConcept,
  chapterConcepts: DraftConcept[],
  all: DraftConcept[],
  lines: Line[],
  lang: LearningLanguage,
): DraftLesson {
  const t = T[lang];
  const context = sentencesOf(lines.filter((l) => l.page >= concept.pages.from && l.page <= concept.pages.to + 1)).map((s) => s.text);
  const start = Math.max(0, context.indexOf(concept.summary));
  // The concept's passage ends where another concept's defining sentence begins.
  const otherSummaries = new Set(all.filter((c) => c !== concept).map((c) => c.summary));
  const end = context.findIndex((s, i) => i > start && otherSummaries.has(s));
  const around = context.slice(start, end === -1 ? start + 5 : Math.min(end, start + 5));
  const bigIdea = compact(concept.summary, 15);
  const others = all.filter((c) => c !== concept);
  // Neighbours from the same chapter first: they're the ones a learner confuses.
  const related = [...chapterConcepts.filter((c) => c !== concept), ...others.filter((c) => !chapterConcepts.includes(c))].map(
    (c) => ({ title: c.title, bigIdea: compact(c.summary, 15) }),
  );

  // Key points: the sentences AFTER the defining one, condensed, never repeating the big idea.
  const keyPoints = around
    .slice(1)
    .map((s) => compact(s, 12))
    .filter((k, i, list) => !similar(k, bigIdea) && list.findIndex((o) => similar(o, k)) === i)
    .slice(0, 3);

  const activity =
    activityFromText(concept.type, { title: concept.title, bigIdea }, around, related, lang) ??
    cardsActivity({ title: concept.title, bigIdea }, around, related);

  const quiz: DraftQuestion[] = [];
  // Q1: which short description is this concept? (big ideas, not full sentences)
  const wrongIdeas = related.map((r) => r.bigIdea).filter((b) => !similar(b, bigIdea));
  if (wrongIdeas.length > 0) quiz.push(mcq(t.describes(concept.title), bigIdea, pick(wrongIdeas, 3), concept.summary, t, concept));

  // Q2: the big idea with the term hidden → which concept?
  if (related.length > 0) {
    const masked = bigIdea.replace(new RegExp(escapeRegExp(concept.title), "gi"), "___");
    quiz.push(mcq(`${t.whichConcept}\n“${masked}”`, concept.title, pick(related.map((r) => r.title), 3), concept.summary, t, concept));
  }

  // Q3: complete a short sentence from the course with its key word.
  const fillFrom = [...around.slice(1), concept.summary].filter((s) => s.split(/\s+/).length <= 25)[0] ?? concept.summary;
  const word = [...fillFrom.matchAll(/\p{L}{6,}/gu)]
    .filter((m) => m.index > 0)
    .map((m) => m[0])
    .sort((a, b) => b.length - a.length)[0];
  const decoys = [...new Set(all.flatMap((c) => [...c.summary.matchAll(/\p{L}{6,}/gu)].map((m) => m[0])))].filter(
    (w) => w.toLowerCase() !== word?.toLowerCase(),
  );
  if (word && decoys.length >= 2) {
    const blanked = fillFrom.replace(new RegExp(`(?<!\\p{L})${escapeRegExp(word)}(?!\\p{L})`, "u"), "_____");
    quiz.push(mcq(`${t.fill}\n“${shorten(blanked, 200)}”`, word, pick(decoys, 3), fillFrom, t, concept));
  }

  if (quiz.length === 0) quiz.push(mcq(t.describes(concept.title), bigIdea, [t.noneSentence], concept.summary, t, concept));

  return {
    activityKind: suggestedActivity(concept.type, undefined),
    bigIdea,
    activity,
    keyPoints,
    // Offline, the only full explanation is the PDF itself: it's shown as the source passage.
    explanation: "",
    quiz,
  };
}

function mcq(
  prompt: string,
  correct: string,
  wrong: string[],
  source: string,
  t: (typeof T)[LearningLanguage],
  concept: DraftConcept,
): DraftQuestion {
  const choices = [correct, ...wrong.filter((w) => w !== correct)].slice(0, 4);
  // Deterministic shuffle so the right answer isn't always first.
  const offset = hash(prompt + correct) % choices.length;
  const rotated = [...choices.slice(offset), ...choices.slice(0, offset)];
  const pages = concept.pages.from === concept.pages.to ? `${concept.pages.from}` : `${concept.pages.from}–${concept.pages.to}`;
  return {
    prompt,
    choices: rotated,
    answerIndex: rotated.indexOf(correct),
    explanation: `${t.from(pages)} “${compact(source, 25)}”`,
  };
}

function hash(text: string) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Deterministic pick of up to n distinct items. */
function pick<T>(items: T[], n: number): T[] {
  return [...new Set(items)].slice(0, n);
}

function shorten(text: string, max = 180) {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
