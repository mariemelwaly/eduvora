#!/usr/bin/env node
/**
 * Prints the world each PDF gets (theme, evidence words, districts, objects, links), from the
 * real pipeline: PDF → grounded course → world design. No network.
 *   node scripts/eval/world-design.mjs [pdf paths…]
 */
import "./ts-loader.mjs";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { projectRoot, toUrl } from "./ts-loader.mjs";

const mod = (p) => import(toUrl(join(projectRoot, "src", p)));
const { analyzePdf } = await mod("lib/pipeline/analyzePdf.ts");
const { designWorld } = await mod("features/world/design.ts");
const { courseText } = await mod("features/world/courseText.ts");

const files = process.argv.slice(2);
const defaults = ["d1-theory-cells-en", "d2-tables-economie-fr", "d3-formulas-kinematics-en", "d4-exercices-probabilites-fr", "d6-arabic-electricity-ar", "d7-gestion-entreprise-fr", "d8-networks-en"].map((n) => join(projectRoot, "scripts/fixtures/eval", `${n}.pdf`));
for (const file of files.length ? files : defaults) {
  const lang = /-fr|_fr/.test(file) ? "fr" : /-ar|_ar/.test(file) ? "ar" : "en";
  const out = await analyzePdf(new Uint8Array(await readFile(file)), { title: basename(file, ".pdf"), language: lang, engine: "local" });
  const design = designWorld(courseText(out.chapters, out.lessons));
  console.log(`\n### ${basename(file)} → theme: ${design.theme.toUpperCase()}${design.evidence.length ? `  (from: ${design.evidence.join(", ")})` : ""}`);
  for (const ch of out.chapters) {
    const d = design.districts[ch.id];
    console.log(`  ${ch.title}  →  district ${d.id}${d.evidence ? ` («${d.evidence}»)` : ""}`);
    for (const k of ch.concepts) {
      const o = design.objects[k.id];
      console.log(`      ${k.title.padEnd(34)} → ${o.id}${o.evidence ? ` («${o.evidence}»)` : " (by type)"}`);
    }
  }
  const title = (id) => out.chapters.flatMap((c) => c.concepts).find((k) => k.id === id)?.title;
  for (const l of design.links) console.log(`  link: ${title(l.from)} — ${title(l.to)}   ← "${l.evidence.slice(0, 80)}"`);
}
