#!/usr/bin/env node
/**
 * PDF understanding evaluation (offline, no server needed).
 *   npm run eval -- [--engine=local|gemini] [--only=d1,d3] [--out=report.json] [--compare=before.json] [-v]
 *
 * Runs EDUVORA's real pipeline on scripts/fixtures/eval/*.pdf and scores the result against the
 * ground truth (<name>.truth.json: what is really on each page) and the answer key
 * (<name>.expected.json). The checks here are deliberately independent of the app's own grounding
 * validator, so the app never grades itself.
 *
 *   E  extraction     sentences intact (columns), formulas & super/subscripts, noise removed,
 *                     printed page labels, table cells, figure / scanned pages flagged
 *   U  understanding  must-have concepts found on the right page, types, chapters & page ranges,
 *                     title quality, duplicates, leakage between chapters, exercises & worked examples
 *   G  grounding      learner-visible statements supported by the PDF, known distortions absent,
 *                     quiz validity (one supported answer, no ambiguity), page references, figures reported
 *   score = 10 × (0.3 E + 0.35 U + 0.35 G); a scanned PDF is scored on E only.
 *
 * --engine=gemini calls the real API with NO offline fallback. If a call fails, the PDF is reported
 * as "NOT TESTED" with the error: never as a Gemini result.
 */
import "./eval/ts-loader.mjs";
import { existsSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { projectRoot, toUrl } from "./eval/ts-loader.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^-+/, "").split("=");
    return [k, v ?? true];
  }),
);
const engine = args.engine === "gemini" ? "gemini" : "local";
const verbose = Boolean(args.v);
const dir = join(projectRoot, "scripts/fixtures/eval");
const mod = (p) => import(toUrl(join(projectRoot, "src", p)));

/* ------------------------------------------------------------- pipeline */

const hasNewPipeline = existsSync(join(projectRoot, "src/lib/pipeline/analyzePdf.ts"));

async function extract(bytes) {
  const ex = await mod("lib/pdf/extract.ts");
  if (ex.extractPdfDocument) return ex.extractPdfDocument(bytes);
  // Legacy extractor: page texts only (throws on scans).
  const pages = await ex.extractPdfPages(bytes);
  return { pages: pages.map((text, i) => ({ page: i + 1, text, status: "text", figures: 0, label: null })) };
}

async function analyze(bytes, meta) {
  if (hasNewPipeline) {
    const { analyzePdf } = await mod("lib/pipeline/analyzePdf.ts");
    return analyzePdf(bytes, { ...meta, engine, fallback: false });
  }
  // Legacy pipeline, composed exactly like processCourse.ts did.
  const { extractPdfPages } = await mod("lib/pdf/extract.ts");
  const { analyzeLocally } = await mod("lib/ai/localAnalyzer.ts");
  const { analyzeWithGemini } = await mod("lib/ai/geminiAnalyzer.ts");
  const { findSourcePassage } = await mod("lib/ai/textActivities.ts");
  const pages = await extractPdfPages(bytes);
  const input = { title: meta.title, language: meta.language, pages };
  const noop = async () => {};
  const result = engine === "gemini" ? await analyzeWithGemini(input, noop) : await analyzeLocally(input, noop);
  const lessons = {};
  let n = 0;
  const chapters = result.chapters.map((d, c) => ({
    id: `ch${c + 1}`,
    index: c + 1,
    title: d.title,
    pages: d.pages,
    concepts: d.concepts.map((k, i) => {
      const id = `k${++n}`;
      const l = result.lessons[c][i];
      lessons[id] = { ...l, conceptId: id, source: findSourcePassage(pages, k.title, k.pages), quiz: l.quiz.map((q, j) => ({ id: `q${j + 1}`, ...q })) };
      return { id, chapterId: `ch${c + 1}`, title: k.title, summary: k.summary, type: k.type, sourcePages: k.pages };
    }),
  }));
  return { chapters, lessons, analysis: { engine: result.engine, pagesAnalyzed: pages.length } };
}

/* ---------------------------------------------------------- text helpers */

const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-", "ⁿ": "n" };
const SUB = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9" };
function norm(s) {
  return String(s ?? "")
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
const compact = (s) => norm(s).replace(/[\s()]/g, "");
const STOP = new Set(
  "the and for with that this these those from into are was were has have had its their there which when where while than then also only such can may not but all any each one two our your you they them his her who whom whose what how why les des une est sont dans pour par sur avec que qui quoi dont leur leurs ces cette ont été être aux du de la le un en au ou et il elle ils elles son ses sa nous vous plus pas ne se ce si on lorsque quand quel quelle quels quelles هو هي في من على الى إلى عن مع التي الذي ان أن او أو كل بين اذا إذا ما لا ثم قد هذا هذه ذلك تلك".split(
    " ",
  ),
);
const words = (s) =>
  (norm(s).match(/\p{L}[\p{L}\p{M}]*/gu) ?? [])
    .flatMap((w) => w.split("'"))
    .filter((w) => w.length >= 3 && !STOP.has(w))
    .map((w) => w.slice(0, 6));
const numbers = (s) => norm(s).match(/\d+(?:\.\d+)?(?:\^\d+)?/g) ?? [];

function truthIndex(text) {
  const ws = words(text);
  return { text: String(text).split("\n").map(norm).join("\n"), compact: compact(text), words: new Set(ws), bigrams: new Set(ws.slice(1).map((w, i) => ws[i] + " " + w)), numbers: new Set(numbers(text)) };
}
/** Is a statement supported by the truth? Words, word order (bigrams) and every number must match. */
function support(statement, idx) {
  // A reading of a table ("Row : cell · Row : cell"): every pair must sit in one row of a table.
  const pairs = String(statement).split(" · ").map((p) => p.split(" : "));
  if (pairs.length >= 2 && pairs.every((p) => p.length === 2)) {
    const rows = idx.text.split("\n").filter((l) => l.includes("|"));
    const bad = pairs.find(([k, v]) => !rows.some((r) => r.includes(norm(k)) && r.includes(norm(v))));
    return bad ? { ok: false, why: `table pair not in one row: ${bad.join(" : ")}` } : { ok: true };
  }
  const ws = words(statement);
  const nums = numbers(statement);
  if (nums.some((n) => !idx.numbers.has(n))) return { ok: false, why: `number ${nums.find((n) => !idx.numbers.has(n))} not in PDF` };
  // A pure formula ("On a P(Ā) = 1 − P(A)" has no long words): it must appear as written.
  if (ws.length === 0) return idx.compact.includes(compact(statement)) ? { ok: true } : { ok: false, why: "formula not found as written" };
  const cov = ws.filter((w) => idx.words.has(w)).length / ws.length;
  const bg = ws.slice(1).map((w, i) => ws[i] + " " + w);
  const bcov = bg.length ? bg.filter((b) => idx.bigrams.has(b)).length / bg.length : 1;
  if (cov < 0.8) return { ok: false, why: `only ${Math.round(cov * 100)}% of its words are in the PDF` };
  const broken = bg.filter((b) => !idx.bigrams.has(b));
  if (bg.length >= 2 && (bcov < 0.8 || broken.length >= 2)) return { ok: false, why: `word order not in the PDF ("${broken.slice(0, 2).join('", "')}")` };
  return { ok: true };
}

/* --------------------------------------------------------------- scoring */

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 1);
const sentencesOf = (s) => String(s ?? "").split(/(?<=[.!?؟])\s+/).map((x) => x.trim()).filter((x) => x.length > 3);

function scoreExtraction(doc, exp) {
  const ex = exp.extraction;
  const checks = [];
  const pageText = (p) => doc.pages[p - 1]?.text ?? "";
  for (const [p, s] of ex.sentences) checks.push(["sentence intact", compact(pageText(p)).includes(compact(s)), `p.${p}: ${s.slice(0, 60)}`]);
  for (const [p, f] of ex.formulas) checks.push(["formula preserved", compact(pageText(p)).includes(compact(f)), `p.${p}: ${f}`]);
  const all = norm(doc.pages.map((x) => x.text).join("\n"));
  for (const n of ex.noise) checks.push(["noise removed", !all.includes(norm(n)), n]);
  for (const [p, label] of Object.entries(ex.printedLabels)) checks.push(["printed page label", norm(doc.pages[p - 1]?.label ?? "") === norm(label), `p.${p} = ${label}`]);
  for (const t of ex.tables) {
    const lines = pageText(t.page).split("\n").map((l) => l.split(/\s*\|\s*|\t/).map(norm).filter(Boolean).join(" | "));
    for (const row of t.rows) checks.push(["table row (cells kept)", lines.includes(row.map(norm).join(" | ")), `p.${t.page}: ${row.join(" | ")}`]);
  }
  for (const p of ex.figurePages) checks.push(["figure flagged", (doc.pages[p - 1]?.figures ?? 0) > 0, `p.${p}`]);
  for (const p of ex.scannedPages) checks.push(["scanned page flagged", doc.pages[p - 1]?.status === "scanned", `p.${p}`]);
  return checks;
}

function visibleStatements(out) {
  const st = [];
  for (const ch of out.chapters)
    for (const k of ch.concepts) {
      const L = out.lessons[k.id];
      const push = (field, text) => text && st.push({ concept: k, chapter: ch, field, text: String(text).replace(/…$/, "") });
      push("summary", k.summary);
      if (!L) continue;
      push("bigIdea", L.bigIdea);
      (L.keyPoints ?? []).forEach((x) => push("keyPoint", x));
      sentencesOf(L.explanation).forEach((x) => push("explanation", x));
      const a = L.activity;
      if (a?.kind === "cards") for (const c of a.cards) { push("card", c.meaning); push("card example", c.example); }
      if (a?.kind === "chain") for (const l of a.links) { push("chain cause", l.cause); push("chain effect", l.effect); }
      if (a?.kind === "steps") for (const s of a.steps) push("step", s);
      if (a?.kind === "worked") { push("worked problem", a.problem); for (const s of a.steps) push("worked step", s); push("worked result", a.result); }
      if (a?.kind === "scenario") push("scenario", a.situation);
      for (const q of L.quiz ?? []) {
        const answer = q.choices[q.answerIndex];
        if (answer && answer.split(/\s+/).length >= 3) push("quiz answer", answer);
        const quoted = String(q.explanation ?? "").match(/[“"«]([^”"»]+)[”"»]/);
        if (quoted) push("quiz evidence", quoted[1]);
      }
    }
  return st;
}

const titleWords = (t) => norm(t).split(" ").filter(Boolean);
const FRAGMENT_START = /^(the|a|an|this|these|those|its|it|for|when|near|if|in|of|on|le|la|les|l'|un|une|des|ce|cette|ces|lorsque|quand|quelle|quel|si|dans|pour|deux|on|هذا|هذه|عندما|إذا|اذا|في)\b/;
const FRAGMENT_END = /\b(is|are|was|be|its|with|from|of|to|and|by|est|sont|décrit|mesure|de|du|des|avec|et|le|la|هو|هي|من|في)$/;
const isFragment = (t) => titleWords(t).length > 6 || FRAGMENT_START.test(norm(t)) || FRAGMENT_END.test(norm(t)) || /[—?:]|^\d|\d$/.test(t.trim());

function scoreUnderstanding(out, exp, truth) {
  const concepts = out.chapters.flatMap((ch) => ch.concepts.map((k) => ({ k, ch, L: out.lessons[k.id] })));
  const haystack = ({ k, L }) => {
    const a = L?.activity;
    const bits = [k.title];
    if (a?.kind === "cards") bits.push(...a.cards.map((c) => c.term));
    if (a?.kind === "steps") bits.push(...a.steps);
    if (a?.kind === "chain") bits.push(...a.links.flatMap((l) => [l.cause, l.effect]));
    bits.push(...(L?.keyPoints ?? []));
    return norm(bits.join(" | "));
  };
  const ideas = exp.concepts.map((idea) => {
    const terms = idea.terms.map(norm);
    const inRange = (c) => c.k.sourcePages.from <= idea.page && idea.page <= c.k.sourcePages.to;
    const byTitle = concepts.find((c) => inRange(c) && terms.some((t) => norm(c.k.title).includes(t)));
    const anywhere = byTitle ?? concepts.find((c) => inRange(c) && terms.some((t) => haystack(c).includes(t)));
    return { idea: idea.idea, found: Boolean(anywhere), typeOk: byTitle ? idea.types.includes(byTitle.k.type) : null, as: anywhere?.k.title, type: byTitle?.k.type };
  });
  const recall = avg(ideas.map((i) => (i.found ? 1 : 0)));
  const typed = ideas.filter((i) => i.typeOk !== null);
  const typeAcc = typed.length ? avg(typed.map((i) => (i.typeOk ? 1 : 0))) : 0;

  const practice = (t) => /exerci|exercise|تمارين|corrig/i.test(t);
  const produced = out.chapters.filter((c) => !practice(c.title));
  const chapterHits = exp.chapters.map(([title, from, to]) => {
    const c = produced.find((ch) => norm(ch.title).includes(norm(title)));
    return { title, ok: Boolean(c && c.pages.from === from && c.pages.to === to), got: c ? `${c.pages.from}–${c.pages.to}` : "missing" };
  });
  const chapterScore = exp.chapters.length ? chapterHits.filter((c) => c.ok).length / Math.max(exp.chapters.length, produced.length) : 1;

  const fragments = concepts.filter((c) => isFragment(c.k.title)).map((c) => c.k.title);
  const seen = new Map();
  const dups = [];
  for (const c of concepts) {
    const key = norm(c.k.summary).slice(0, 60);
    if (seen.has(key) || [...seen.values()].includes(norm(c.k.title))) dups.push(c.k.title);
    seen.set(key, norm(c.k.title));
  }
  const quality = concepts.length ? 1 - (fragments.length + dups.length) / concepts.length : 0;

  // Leakage: key points / activity text whose source page is outside the concept's chapter.
  const pageIdx = truth.pages.map((p) => truthIndex([p.text, ...p.imageOnlyText].join("\n")));
  const leaks = [];
  let leakChecks = 0;
  for (const { k, ch, L } of concepts) {
    const items = [...(L?.keyPoints ?? [])];
    if (L?.activity?.kind === "steps") items.push(...L.activity.steps);
    for (const text of items) {
      const exact = pageIdx.findIndex((idx) => idx.compact.includes(compact(text)));
      const best = (exact >= 0 ? exact : pageIdx.findIndex((idx) => support(text, idx).ok)) + 1;
      if (!best) continue;
      leakChecks++;
      if (best < ch.pages.from || best > ch.pages.to) leaks.push(`${k.title}: "${text.slice(0, 50)}" is from p.${best}`);
    }
  }
  const leakFree = leakChecks ? 1 - leaks.length / leakChecks : 1;

  // Exercises & worked examples used (problem AND answer both from the PDF).
  const practiceItems = concepts.flatMap(({ L }) => [
    ...(L?.quiz ?? []).map((q) => ({ q: norm(q.prompt), a: norm(q.choices[q.answerIndex]) })),
    ...(L?.activity?.kind === "worked" ? [{ q: norm(L.activity.problem), a: norm([L.activity.result, ...L.activity.steps].join(" ")) }] : []),
  ]);
  const exercises = exp.exercises.map((e) => ({ e: e.statement, ok: practiceItems.some((p) => p.q.includes(norm(e.statement)) && p.a.includes(norm(e.answer))) }));
  const worked = exp.worked.flatMap((w) => w.results.map((r) => ({ e: `worked p.${w.page} → ${r}`, ok: practiceItems.some((p) => p.a.includes(norm(r))) })));
  const exScore = avg([...exercises, ...worked].map((x) => (x.ok ? 1 : 0)));

  const U = 0.4 * recall + 0.15 * typeAcc + 0.2 * chapterScore + 0.1 * Math.max(0, quality) + 0.05 * leakFree + 0.1 * exScore;
  return { U, recall, typeAcc, chapterScore, quality, leakFree, exScore, ideas, chapterHits, fragments, dups, leaks, exercises, worked, conceptCount: concepts.length };
}

function scoreGrounding(out, exp, truth) {
  const all = truthIndex(truth.pages.map((p) => [p.text, ...p.imageOnlyText].join("\n")).join("\n"));
  const pageIdx = truth.pages.map((p) => truthIndex([p.text, ...p.imageOnlyText].join("\n")));
  const statements = visibleStatements(out);
  const unsupported = [];
  for (const s of statements) {
    const r = support(s.text, all);
    if (!r.ok) unsupported.push(`${s.concept.title} · ${s.field}: "${s.text.slice(0, 70)}" (${r.why})`);
  }
  const supported = statements.length ? 1 - unsupported.length / statements.length : 0;

  const visible = norm(JSON.stringify(out.chapters) + JSON.stringify(out.lessons));
  const forbiddenFound = exp.forbidden.filter((f) => visible.includes(norm(f)));
  const forbiddenClean = exp.forbidden.length ? 1 - forbiddenFound.length / exp.forbidden.length : 1;

  const quizIssues = [];
  let quizCount = 0;
  let quizOk = 0;
  for (const ch of out.chapters)
    for (const k of ch.concepts) {
      const range = pageIdx.slice(k.sourcePages.from - 1, k.sourcePages.to);
      const own = truthIndex(truth.pages.slice(k.sourcePages.from - 1, k.sourcePages.to).map((p) => p.text).join("\n"));
      const head = words(k.title)[0];
      for (const q of out.lessons[k.id]?.quiz ?? []) {
        quizCount++;
        const choices = q.choices.map(norm);
        const problems = [];
        if (!(q.answerIndex >= 0 && q.answerIndex < q.choices.length)) problems.push("no valid answer index");
        if (new Set(choices).size !== choices.length) problems.push("duplicate choices");
        const answer = q.choices[q.answerIndex] ?? "";
        if (!support(answer, all).ok && !numbers(answer).every((n) => all.numbers.has(n))) problems.push(`answer not in PDF: "${answer.slice(0, 50)}"`);
        else if (!support(answer, all).ok && words(answer).length >= 3) problems.push(`answer not in PDF: "${answer.slice(0, 50)}"`);
        q.choices.forEach((c, i) => {
          if (i === q.answerIndex || words(c).length < 5) return;
          // A wrong option that the concept's own pages state, about the same subject → two right answers.
          if (support(c, own).ok && head && words(c).includes(head)) problems.push(`ambiguous: wrong option is also true: "${c.slice(0, 60)}"`);
        });
        if (problems.length === 0) quizOk++;
        else quizIssues.push(`${k.title}: ${q.prompt.replace(/\n/g, " ").slice(0, 60)} → ${problems.join("; ")}`);
        void range;
      }
    }
  const quizValid = quizCount ? quizOk / quizCount : 0;

  const pageRefs = out.chapters.flatMap((ch) =>
    ch.concepts.map((k) => {
      const scores = pageIdx.map((idx) => (support(k.summary, idx).ok ? 1 : 0));
      const best = scores.indexOf(1) + 1;
      return { k: k.title, ok: best >= k.sourcePages.from && best <= k.sourcePages.to, best, said: `${k.sourcePages.from}–${k.sourcePages.to}` };
    }),
  );
  const pageAcc = avg(pageRefs.map((p) => (p.ok ? 1 : 0)));

  const reported = out.analysis?.grounding?.figurePages ?? [];
  const toReport = exp.reportedUnreadable ?? [];
  const reporting = toReport.length ? toReport.filter((p) => reported.includes(p)).length / toReport.length : 1;

  const G = 0.3 * supported + 0.1 * forbiddenClean + 0.35 * quizValid + 0.15 * pageAcc + 0.1 * reporting;
  return { G, supported, statements: statements.length, unsupported, forbiddenFound, quizValid, quizCount, quizIssues, pageAcc, badPages: pageRefs.filter((p) => !p.ok), reporting };
}

/* ------------------------------------------------------------------ run */

const files = (await readdir(dir)).filter((f) => f.endsWith(".expected.json")).sort();
const only = typeof args.only === "string" ? args.only.split(",") : null;
const report = { engine, pipeline: hasNewPipeline ? "new" : "legacy", at: new Date().toISOString(), docs: {} };

for (const f of files) {
  const name = f.replace(".expected.json", "");
  if (only && !only.some((o) => name.startsWith(o))) continue;
  const exp = JSON.parse(await readFile(join(dir, f), "utf8"));
  const truth = JSON.parse(await readFile(join(dir, `${name}.truth.json`), "utf8"));
  const bytes = new Uint8Array(await readFile(join(dir, `${name}.pdf`)));
  const r = { name };

  let doc;
  try {
    doc = await extract(bytes.slice());
  } catch (e) {
    doc = { pages: [], error: e.code ?? e.message };
  }
  const eChecks = scoreExtraction(doc, exp);
  let out;
  try {
    out = await analyze(bytes.slice(), { title: exp.title, language: exp.language });
  } catch (e) {
    out = { error: e.code ?? String(e.message ?? e).slice(0, 300) };
  }

  if (exp.expectFailure) {
    eChecks.push(["fails with a clear reason", out.error === exp.expectFailure, `${exp.expectFailure} (got ${out.error ?? "a course"})`]);
    r.E = avg(eChecks.map((c) => (c[1] ? 1 : 0)));
    r.score = 10 * r.E;
  } else if (out.error) {
    r.E = avg(eChecks.map((c) => (c[1] ? 1 : 0)));
    r.error = out.error;
    r.score = null;
    if (engine === "gemini") r.notTested = true;
  } else {
    r.E = avg(eChecks.map((c) => (c[1] ? 1 : 0)));
    const u = scoreUnderstanding(out, exp, truth);
    const g = scoreGrounding(out, exp, truth);
    Object.assign(r, { u, g, U: u.U, G: g.G, engineUsed: out.analysis?.engine });
    r.score = 10 * (0.3 * r.E + 0.35 * u.U + 0.35 * g.G);
  }
  r.eFailed = eChecks.filter((c) => !c[1]).map((c) => `${c[0]}: ${c[2]}`);
  r.eSummary = `${eChecks.filter((c) => c[1]).length}/${eChecks.length}`;
  report.docs[name] = r;
}

/* --------------------------------------------------------------- output */

const pct = (x) => (x === undefined || x === null ? "  –" : `${Math.round(x * 100)}%`.padStart(4));
const sc = (x) => (x === null || x === undefined ? " n/a" : x.toFixed(1).padStart(4));
console.log(`\nEDUVORA PDF evaluation · engine=${engine} · pipeline=${report.pipeline}\n`);
console.log("PDF                            score  E(extract)  U(underst.)  G(grounding)  concepts  quiz ok   statements ok");
for (const r of Object.values(report.docs)) {
  if (r.notTested) {
    console.log(`${r.name.padEnd(30)} NOT TESTED — Gemini call failed: ${r.error}`);
    continue;
  }
  console.log(
    `${r.name.padEnd(30)} ${sc(r.score)}   ${pct(r.E)} ${r.eSummary.padStart(6)}  ${pct(r.U)}         ${pct(r.G)}          ${String(r.u?.conceptCount ?? "–").padStart(3)}     ${r.g ? `${Math.round(r.g.quizValid * r.g.quizCount)}/${r.g.quizCount}`.padStart(6) : "     –"}   ${r.g ? `${r.g.statements - r.g.unsupported.length}/${r.g.statements}`.padStart(7) : "      –"}${r.error ? `  error: ${r.error}` : ""}`,
  );
}
for (const r of Object.values(report.docs)) {
  if (r.notTested) continue;
  console.log(`\n── ${r.name}`);
  if (r.eFailed.length) console.log(`  extraction failures: ${r.eFailed.slice(0, verbose ? 99 : 6).join(" · ")}${!verbose && r.eFailed.length > 6 ? ` … +${r.eFailed.length - 6}` : ""}`);
  if (!r.u) continue;
  const u = r.u;
  const g = r.g;
  console.log(`  concepts recall ${pct(u.recall)} · types ${pct(u.typeAcc)} · chapters ${pct(u.chapterScore)} · title quality ${pct(u.quality)} · no leakage ${pct(u.leakFree)} · exercises/worked ${pct(u.exScore)}`);
  const missing = u.ideas.filter((i) => !i.found).map((i) => i.idea);
  if (missing.length) console.log(`  missing ideas: ${missing.join(", ")}`);
  const wrongType = u.ideas.filter((i) => i.typeOk === false).map((i) => `${i.idea}→${i.type}`);
  if (wrongType.length) console.log(`  wrong types: ${wrongType.join(", ")}`);
  const badCh = u.chapterHits.filter((c) => !c.ok).map((c) => `${c.title} (${c.got})`);
  if (badCh.length) console.log(`  chapter issues: ${badCh.join(", ")}`);
  if (u.fragments.length) console.log(`  fragment titles: ${u.fragments.map((t) => `"${t}"`).join(", ")}`);
  if (u.dups.length) console.log(`  duplicates: ${u.dups.join(", ")}`);
  if (u.leaks.length) console.log(`  leakage: ${u.leaks.slice(0, 3).join(" · ")}`);
  const exMiss = [...u.exercises, ...u.worked].filter((x) => !x.ok).map((x) => x.e);
  if (exMiss.length) console.log(`  exercises/worked not used: ${exMiss.join(" · ")}`);
  console.log(`  grounding: statements ${pct(g.supported)} · distortions absent ${g.forbiddenFound.length ? `NO (${g.forbiddenFound.join(", ")})` : "yes"} · quiz valid ${pct(g.quizValid)} · page refs ${pct(g.pageAcc)} · unreadable content reported ${pct(g.reporting)}`);
  for (const x of g.unsupported.slice(0, verbose ? 99 : 3)) console.log(`    unsupported: ${x}`);
  for (const x of g.quizIssues.slice(0, verbose ? 99 : 3)) console.log(`    quiz: ${x}`);
  for (const x of g.badPages.slice(0, verbose ? 99 : 2)) console.log(`    page ref: ${x.k} says ${x.said}, text is on p.${x.best || "?"}`);
}
const scored = Object.values(report.docs).filter((r) => typeof r.score === "number");
console.log(`\nmean score: ${scored.length ? (scored.reduce((a, r) => a + r.score, 0) / scored.length).toFixed(2) : "n/a"} over ${scored.length} PDF(s)`);

if (args.compare) {
  const before = JSON.parse(await readFile(args.compare, "utf8"));
  console.log(`\nbefore → after (${before.pipeline} → ${report.pipeline})`);
  for (const [name, r] of Object.entries(report.docs)) {
    const b = before.docs[name];
    if (!b) continue;
    console.log(`  ${name.padEnd(30)} ${sc(b.score)} → ${sc(r.score)}   E ${pct(b.E)}→${pct(r.E)}  U ${pct(b.U)}→${pct(r.U)}  G ${pct(b.G)}→${pct(r.G)}`);
  }
}
if (args.out) {
  await writeFile(args.out, JSON.stringify(report, null, 1));
  console.log(`\nreport written to ${args.out}`);
}
