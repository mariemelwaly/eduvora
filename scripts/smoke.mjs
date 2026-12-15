#!/usr/bin/env node
/**
 * End-to-end smoke test against a running server (npm run dev / npm start).
 *   node scripts/smoke.mjs [baseUrl]        default http://localhost:3000
 * Uploads each fixture PDF into a fresh demo workspace, waits for the analysis,
 * then opens the course, a lesson and the world page in its language.
 * The workspace is created by hand-made cookies (same values the demo sets).
 */
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const cookie = `eduvora_demo=1; eduvora_ws=${randomUUID()}`;
const fixtures = [
  ["sample-course-en.pdf", "Introduction to Ecology", "en"],
  ["sample-course-fr.pdf", "Structures de données", "fr"],
  ["sample-course-ar.pdf", "دورة الماء", "ar"],
];
let failed = 0;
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

  for (const path of [`/${lang}/space/courses/${courseId}`, `/${lang}/space/courses/${courseId}/learn/k1`, `/${lang}/space/courses/${courseId}/world`]) {
    const page = await get(path);
    check(page.status === 200, `${lang}: GET ${path.replace(courseId, ":id")} → ${page.status}`);
  }
}

const anonymous = await fetch(`${base}/api/courses`, { method: "POST", body: new FormData() });
check(anonymous.status === 401, "upload without a demo session is refused");

console.log(failed ? `\n${failed} check(s) failed` : "\nAll smoke checks passed");
process.exit(failed ? 1 : 0);
