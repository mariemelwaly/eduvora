import { CATALOG, type CatalogPick, type WorldTheme } from "./catalog";

/*
 * WORLD DESIGNER: a course's grounded content → its world.
 *   theme      from the course's subject terms (or "neutral" when they are too few or too mixed)
 *   district   for each chapter, from its own terms
 *   object     for each concept, from its own terms (else a neutral form for its concept type)
 *   links      only where a concept's PDF passage names another concept
 * Every choice keeps the word of the PDF that caused it, so the world can say why it looks the way
 * it does. Deterministic, no network: works offline, and for courses made before this existed.
 */

export type ConceptText = {
  id: string;
  title: string;
  summary: string;
  type: "definition" | "relationship" | "calculation" | "procedure" | "application";
  /** Other grounded text of the concept: PDF passage, key points, big idea. */
  extra: string[];
  /** Terms the lesson defines (flash-card terms). */
  terms: string[];
};
export type ChapterText = { id: string; title: string; concepts: ConceptText[] };

export type Choice = { id: string; evidence: string | null };
export type WorldLink = { from: string; to: string; evidence: string };
export type WorldDesign = {
  theme: WorldTheme;
  /** Words of the PDF that decided the theme. */
  evidence: string[];
  districts: Record<string, Choice>;
  objects: Record<string, Choice>;
  links: WorldLink[];
};

/* ------------------------------------------------------------------ text */

const norm = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[’‘]/g, "'");
const ARABIC = /[؀-ۿ]/;

type Indexed = { text: string; norm: string; tokens: string[]; normTokens: string[] };
function index(text: string): Indexed {
  const tokens = text.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  return { text, norm: ` ${norm(text).replace(/[^\p{L}\p{N}'-]+/gu, " ")} `, tokens, normTokens: tokens.map(norm) };
}

/** The word of `t` a keyword matches (original spelling), or null. */
function find(keyword: string, t: Indexed): string | null {
  const exact = keyword.startsWith("=");
  const kw = norm(exact ? keyword.slice(1) : keyword);
  if (/[\s']/.test(kw)) {
    const at = t.norm.indexOf(` ${kw}`);
    return at >= 0 ? keyword.replace(/^=/, "") : null;
  }
  // Arabic words take attached prefixes (ال، و، ب، ل): a substring match.
  const i = t.normTokens.findIndex((w) => (ARABIC.test(kw) ? w.includes(kw) : exact ? w === kw : w.startsWith(kw)));
  return i >= 0 ? t.tokens[i] : null;
}

/** Weighted keyword score of a set of weighted texts, with the words that matched (best first). */
function score(keywords: string[], texts: Array<{ t: Indexed; w: number }>) {
  let total = 0;
  const found: Array<{ word: string; weight: number }> = [];
  for (const k of keywords) {
    let best = 0;
    let hits = 0;
    let word: string | null = null;
    for (const { t, w } of texts) {
      const m = find(k, t);
      if (!m) continue;
      hits++;
      if (w > best) {
        best = w;
        word = m;
      }
    }
    if (word) {
      total += best * (1 + 0.3 * Math.min(hits - 1, 5));
      found.push({ word, weight: best * hits });
    }
  }
  found.sort((a, b) => b.weight - a.weight);
  const words = found.map((f) => f.word).filter((w, i, all) => all.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i);
  return { total, distinct: found.length, words };
}

function choose(picks: CatalogPick[], texts: Array<{ t: Indexed; w: number }>, avoid: Set<string>, natural?: string): Choice | null {
  const scored = picks
    .filter((p) => p.keywords.length)
    .map((p) => ({ p, s: score(p.keywords, texts) }))
    .filter((x) => x.s.total > 0)
    .sort((a, b) => b.s.total - a.s.total);
  if (!scored.length) return null;
  // Close candidates only (≥ 60 % of the best): the natural form for the concept type first,
  // then variety (something not used nearby), else the best.
  const close = scored.filter((x) => x.s.total >= scored[0].s.total * 0.6);
  const pick = close.find((x) => x.p.id === natural) ?? close.find((x) => !avoid.has(x.p.id)) ?? scored[0];
  return { id: pick.p.id, evidence: pick.s.words[0] ?? null };
}

/* ---------------------------------------------------------------- design */

/** Minimum evidence for a themed world: distinct subject terms, total weight, lead over the next subject. */
const MIN_DISTINCT = 4;
const MIN_SCORE = 8;
const MIN_LEAD = 1.35;

export function designWorld(chapters: ChapterText[]): WorldDesign {
  const texts: Array<{ t: Indexed; w: number }> = [];
  for (const ch of chapters) {
    texts.push({ t: index(ch.title), w: 3 });
    for (const c of ch.concepts) {
      texts.push({ t: index(c.title), w: 2 }, { t: index(c.summary), w: 1 });
      for (const term of c.terms) texts.push({ t: index(term), w: 2 });
      for (const e of c.extra) texts.push({ t: index(e), w: 0.5 });
    }
  }

  const ranked = (Object.keys(CATALOG) as Array<keyof typeof CATALOG>)
    .map((theme) => ({ theme, s: score(CATALOG[theme].lexicon, texts) }))
    .sort((a, b) => b.s.total - a.s.total);
  const [best, second] = ranked;
  const themed = best.s.distinct >= MIN_DISTINCT && best.s.total >= MIN_SCORE && best.s.total >= MIN_LEAD * (second?.s.total ?? 0);
  const theme: WorldTheme = themed ? best.theme : "neutral";

  const districts: Record<string, Choice> = {};
  const objects: Record<string, Choice> = {};
  const usedDistricts = new Set<string>();
  for (const ch of chapters) {
    if (theme === "neutral") {
      districts[ch.id] = { id: "neutral", evidence: null };
      for (const c of ch.concepts) objects[c.id] = { id: c.type, evidence: null };
      continue;
    }
    const entry = CATALOG[theme];
    const chTexts = [{ t: index(ch.title), w: 3 }, ...ch.concepts.flatMap((c) => [{ t: index(c.title), w: 2 }, { t: index(c.summary), w: 1 }])];
    const d = choose(entry.districts, chTexts, usedDistricts) ?? { id: entry.districts[entry.districts.length - 1].id, evidence: null };
    districts[ch.id] = d;
    usedDistricts.add(d.id);

    const usedObjects = new Set<string>();
    for (const c of ch.concepts) {
      const cTexts = [{ t: index(c.title), w: 3 }, ...c.terms.map((x) => ({ t: index(x), w: 2 })), { t: index(c.summary), w: 1 }];
      const o = choose(entry.objects, cTexts, usedObjects, entry.byType[c.type]) ?? { id: entry.byType[c.type], evidence: null };
      objects[c.id] = o;
      usedObjects.add(o.id);
    }
  }

  return { theme, evidence: themed ? best.s.words.slice(0, 6) : [], districts, objects, links: relationLinks(chapters) };
}

/**
 * A link where a concept's own grounded text names another concept by its title. Titles found in
 * more than a third of the concepts ("Cell" in a cell-biology course) say nothing specific: skipped.
 */
function relationLinks(chapters: ChapterText[]): WorldLink[] {
  const all = chapters.flatMap((ch) => ch.concepts);
  const flat = (s: string) => ` ${norm(s).replace(/[^\p{L}\p{N}'-]+/gu, " ").trim()} `;
  const textOf = (c: ConceptText) => [c.summary, ...c.extra].flatMap((s) => s.split(/(?<=[.!?؟])\s+/));
  const mentions = (sentence: string, title: string) => {
    const f = flat(sentence);
    const n = flat(title).trim();
    return f.includes(` ${n} `) || f.includes(` ${n}s `);
  };
  const common = new Set(all.filter((b) => all.filter((a) => a !== b && textOf(a).some((s) => mentions(s, b.title))).length > all.length / 3).map((b) => b.id));
  const links: WorldLink[] = [];
  const seen = new Set<string>();
  for (const a of all) {
    let count = 0;
    for (const b of all) {
      if (a === b || common.has(b.id) || count >= 3 || norm(b.title).length < 4) continue;
      const sentence = textOf(a).find((s) => mentions(s, b.title));
      const key = [a.id, b.id].sort().join("|");
      if (!sentence || seen.has(key)) continue;
      seen.add(key);
      links.push({ from: a.id, to: b.id, evidence: sentence.length > 160 ? `${sentence.slice(0, 157)}…` : sentence });
      count++;
    }
  }
  return links;
}
