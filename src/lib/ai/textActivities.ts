import "server-only";
import type { ConceptType, LearningLanguage, LessonActivity, PageRange } from "@/types/domain";

/*
 * Turns PDF text into short, structured learning material — without inventing facts.
 * Used by the offline analyzer, and as a safety net when the AI returns an unusable activity.
 */

/* ------------------------------------------------------------------ text */

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?؟])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && /\p{L}{3}/u.test(s));
}

const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** At most `max` words, cut at a clause boundary when possible; never ends mid-word. */
export function compact(sentence: string, max = 15): string {
  const clean = sentence.replace(/\s+/g, " ").trim();
  // A complete sentence a little over the limit reads better (and stays accurate) than a cut one.
  if (words(clean).length <= Math.ceil(max * 1.5)) return clean;
  const clause = clean.split(/(?<=[,;،؛])\s+|\s+[-–—]\s+/)[0];
  if (words(clause).length >= 4 && words(clause).length <= max) return clause.replace(/[,;،؛]$/, "");
  return `${words(clean).slice(0, max).join(" ")}…`;
}

export const normalize = (s: string) => s.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** True when two texts say (almost) the same thing — used to avoid repeating content. */
export function similar(a: string, b: string) {
  const wa = new Set(normalize(a).split(" "));
  const wb = normalize(b).split(" ");
  if (wb.length === 0) return false;
  const shared = wb.filter((w) => wa.has(w)).length;
  return shared / Math.max(wa.size, wb.length) > 0.6;
}

const HEADING_RE = /^(chapter|chapitre|unit|unité|part|partie|module|lesson|leçon|section|الفصل|الوحدة|الباب|الدرس)(?![\p{L}])|^(\d{1,2}(\.\d{1,2}){0,2}|[IVX]{1,4})[.)]?\s+\p{L}/iu;

/** True for a title line: short, no final punctuation, and numbered/"Chapter …" or first on its page. */
export function isHeadingLine(line: string, firstOnPage: boolean) {
  const t = line.trim();
  if (t.length === 0 || t.length > 70 || /[.!?؟:;,،]$/.test(t) || words(t).length > 12) return false;
  return HEADING_RE.test(t) || firstOnPage;
}

/** Page text without its title lines, so headings never get glued to the next sentence. */
export function bodyText(page: string) {
  const lines = page.split("\n");
  return lines.filter((line, i) => !isHeadingLine(line, lines.slice(0, i).every((l) => l.trim() === ""))).join("\n");
}

/* ---------------------------------------------------------------- source */

/**
 * The verbatim passage of the PDF where a concept is explained: the sentence that first names it
 * within its pages, plus the next two. Falls back to the start of its first page.
 */
export function findSourcePassage(pages: string[], title: string, range: PageRange): { pages: PageRange; excerpt: string } {
  const key = normalize(title).split(" ").filter((w) => w.length > 2);
  for (let p = range.from; p <= range.to; p++) {
    const sentences = splitSentences(bodyText(pages[p - 1] ?? ""));
    const at = sentences.findIndex((s) => {
      const n = normalize(s);
      return key.length > 0 && key.every((w) => n.includes(w));
    });
    if (at !== -1) return { pages: { from: p, to: p }, excerpt: sentences.slice(at, at + 3).join(" ").slice(0, 900) };
  }
  const first = splitSentences(bodyText(pages[range.from - 1] ?? "")).slice(0, 3).join(" ");
  return { pages: range, excerpt: first.slice(0, 900) };
}

/* ------------------------------------------------------------ activities */

type Related = { title: string; bigIdea: string };

const EXAMPLE_RE = /(for example|for instance|such as|e\.g\.|par exemple|comme |tel que|telle que|مثل|مثال|على سبيل المثال)/i;
const SEQUENCE_RE = /(^|\s)(first|then|next|after that|finally|afterwards|d'abord|ensuite|puis|enfin|après|أولا|ثم|بعد ذلك|أخيرا)(\s|,|$)/i;
const CAUSE_RE =
  /\s(leads? to|causes?|results? in|increases?|decreases?|reduces?|produces?|allows?|prevents?|entraîne(?:nt)?|provoque(?:nt)?|augmente(?:nt)?|diminue(?:nt)?|réduit|permet(?:tent)?|يؤدي إلى|يسبب|يزيد|ينقص|يقلل|يسمح)\s/i;

const SCENARIO_QUESTION: Record<LearningLanguage, string> = {
  en: "Which idea from your course is at work here?",
  fr: "Quelle idée de votre cours s’applique ici ?",
  ar: "أي فكرة من درسك تنطبق هنا؟",
};
const SCENARIO_RIGHT: Record<LearningLanguage, (t: string) => string> = {
  en: (t) => `Yes — this is ${t}.`,
  fr: (t) => `Oui — c’est ${t}.`,
  ar: (t) => `نعم — هذا هو ${t}.`,
};
const SCENARIO_WRONG: Record<LearningLanguage, (t: string, right: string) => string> = {
  en: (t, right) => `Not ${t}: the situation shows ${right}.`,
  fr: (t, right) => `Pas ${t} : la situation illustre ${right}.`,
  ar: (t, right) => `ليس ${t}: الموقف يوضّح ${right}.`,
};

/**
 * Builds the activity that fits the concept type from the concept's own sentences.
 * Returns null when the text doesn't support that activity honestly.
 */
export function activityFromText(
  type: ConceptType,
  concept: { title: string; bigIdea: string },
  sentences: string[],
  related: Related[],
  lang: LearningLanguage,
): LessonActivity | null {
  switch (type) {
    case "definition":
      return cardsActivity(concept, sentences, related);
    case "relationship": {
      const links = sentences
        .map((s) => {
          const m = s.match(CAUSE_RE);
          if (!m || m.index === undefined) return null;
          const cause = s.slice(0, m.index).trim();
          const effect = `${m[1]} ${s.slice(m.index + m[0].length)}`.trim().replace(/[.!?؟]$/, "");
          return words(cause).length >= 1 && words(effect).length >= 2 ? { cause: compact(cause, 12), effect: compact(effect, 14) } : null;
        })
        .filter((l): l is { cause: string; effect: string } => l !== null)
        .slice(0, 3);
      return links.length > 0 ? { kind: "chain", links } : null;
    }
    case "calculation": {
      const formula = sentences.find((s) => /=|O\(|×|÷|\+|%/.test(s));
      if (!formula) return null;
      const [left, ...right] = formula.split(/\s*=\s*|\s+(?:is|est|هو|هي)\s+(?=O\()/);
      if (right.length === 0) return null;
      const steps = sentences.filter((s) => s !== formula).slice(0, 2).map((s) => compact(s, 18));
      return { kind: "worked", problem: `${compact(left, 14)} = ?`, steps, result: compact(right.join(" = ").replace(/[.]$/, ""), 18) };
    }
    case "procedure": {
      const steps = sentences
        .flatMap((s) => s.split(/,?\s+(?=(?:then|next|finally|ensuite|puis|enfin|ثم)\s)/i))
        .map((s) => compact(s.replace(/[.]$/, ""), 14))
        .filter((s) => words(s).length >= 3);
      const sequenced = sentences.some((s) => SEQUENCE_RE.test(s)) || steps.length >= 3;
      if (steps.length < 2) return null;
      return { kind: "steps", steps: steps.slice(0, 6), orderable: sequenced && steps.length >= 3 };
    }
    case "application": {
      const example = sentences.find((s) => EXAMPLE_RE.test(s));
      const options = [concept, ...related].slice(0, 4);
      if (!example || options.length < 2) return null;
      const masked = example.replace(new RegExp(escapeRegExp(concept.title), "gi"), "…");
      return {
        kind: "scenario",
        situation: compact(masked, 30),
        question: SCENARIO_QUESTION[lang],
        options: rotate(
          options.map((o) => ({
            text: o.title,
            correct: o === concept,
            feedback: o === concept ? SCENARIO_RIGHT[lang](concept.title) : SCENARIO_WRONG[lang](o.title, concept.title),
          })),
          concept.title.length,
        ),
      };
    }
  }
}

/** Always-available activity: this concept and its neighbours as flip cards. */
export function cardsActivity(concept: Related, sentences: string[], related: Related[]): LessonActivity {
  const example = sentences.find((s) => EXAMPLE_RE.test(s));
  return {
    kind: "cards",
    cards: [
      { term: concept.title, meaning: concept.bigIdea, ...(example && { example: compact(example, 20) }) },
      ...related.slice(0, 2).map((r) => ({ term: r.title, meaning: r.bigIdea })),
    ],
  };
}

function rotate<T>(items: T[], by: number) {
  const k = by % items.length;
  return [...items.slice(k), ...items.slice(0, k)];
}

export function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
