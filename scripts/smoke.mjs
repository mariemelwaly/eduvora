#!/usr/bin/env node
/**
 * End-to-end smoke test against a running server (npm run dev / npm start).
 *   node scripts/smoke.mjs [baseUrl] [--engine=gemini|local]
 * Defaults: http://localhost:3000 and --engine=gemini.
 *   gemini  every course must be analyzed by Gemini; an offline fallback FAILS the run.
 *   local   every course must be analyzed offline; says nothing about Gemini.
 * Uploads each fixture PDF into a fresh demo workspace, waits for the analysis,
 * then opens the course, a lesson and the world page in its language.
 * The workspace is created by hand-made cookies (same values the demo sets).
 */
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const base = args.find((a) => !a.startsWith("--")) ?? "http://localhost:3000";
const expected = flags.length ? flags[0].replace(/^--engine=/, "") : "gemini";
if (flags.length > 1 || !["gemini", "local"].includes(expected)) {
  console.error("Usage: node scripts/smoke.mjs [baseUrl] [--engine=gemini|local]");
  process.exit(2);
}
const cookie = `eduvora_demo=1; eduvora_ws=${randomUUID()}`;
const fixtures = [
  ["sample-course-en.pdf", "Introduction to Ecology", "en"],
  ["sample-course-fr.pdf", "Structures de données", "fr"],
  ["sample-course-ar.pdf", "دورة الماء", "ar"],
];
let failed = 0;
const engines = { gemini: 0, local: 0 };
const check = (ok, label) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failed++;
};
const get = (path) => fetch(base + path, { headers: { cookie }, redirect: "manual" });

for (const [file, title, lang] of fixtures) {
  const form = new FormData();
  form.set("file", new Blob([await readFile(new URL(`./fixtures/${file}`, import.meta.url))], { type: "application/pdf" }), file);
  form.set("title", title);
  form.set("language", lang);
  const res = await fetch(`${base}/api/courses`, { method: "POST", body: form, headers: { cookie } });
  const { courseId } = await res.json();
  check(res.status === 202 && courseId, `${lang}: upload accepted`);
  if (!courseId) continue;

  let status;
  const started = Date.now();
  do {
    await new Promise((r) => setTimeout(r, 1500));
    status = await (await get(`/api/courses/${courseId}`)).json();
  } while (status.status === "processing" && Date.now() - started < 5 * 60_000);
  check(status.status === "ready", `${lang}: analysis finished (${status.status}${status.failure ? ` ${status.failure.code}` : ""})`);
  if (status.status === "ready") {
    if (status.engine in engines) engines[status.engine]++;
    check(status.engine === expected, `${lang}: analyzer used: ${status.engine ?? "unknown"} (expected ${expected})`);
  }

  for (const path of [`/${lang}/space/courses/${courseId}`, `/${lang}/space/courses/${courseId}/learn/k1`, `/${lang}/space/courses/${courseId}/world`]) {
    const page = await get(path);
    check(page.status === 200, `${lang}: GET ${path.replace(courseId, ":id")} → ${page.status}`);
  }
}

const anonymous = await fetch(`${base}/api/courses`, { method: "POST", body: new FormData() });
check(anonymous.status === 401, "upload without a demo session is refused");

console.log(`\nAnalyzers used: Gemini ${engines.gemini}/${fixtures.length}, offline ${engines.local}/${fixtures.length}`);
if (expected === "local") console.log("Gemini integration: NOT TESTED (--engine=local)");
else if (engines.gemini === fixtures.length) console.log("Gemini integration: VERIFIED");
else console.log("Gemini integration: NOT VERIFIED. If courses fell back, the server log says why (\"Gemini analysis failed\").");
console.log(failed ? `\n${failed} check(s) failed` : "\nAll smoke checks passed");
process.exit(failed ? 1 : 0);
