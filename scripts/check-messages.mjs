#!/usr/bin/env node
/**
 * Verifies every locale has exactly the same keys as English (the source of truth):
 *   - UI messages:        messages/<locale>/<namespace>.json
 *   - Demo sample content: src/data/demo/content/<locale>.json
 * Usage: npm run i18n:check
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const source = "en";
const locales = ["fr", "ar"];

function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === "object" ? flatten(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

const read = (path) => new Set(flatten(JSON.parse(readFileSync(path, "utf8"))));

/** [label, path to the English file, (locale) => path to the translated file] */
const pairs = [
  ...readdirSync(join(root, "messages", source)).map((file) => [
    `messages/*/${file}`,
    join(root, "messages", source, file),
    (l) => join(root, "messages", l, file),
  ]),
  [
    "demo content",
    join(root, "src/data/demo/content", `${source}.json`),
    (l) => join(root, "src/data/demo/content", `${l}.json`),
  ],
];

let problems = 0;
for (const [label, basePath, pathFor] of pairs) {
  const base = read(basePath);
  for (const locale of locales) {
    const path = pathFor(locale);
    if (!existsSync(path)) {
      console.error(`✗ ${label}: missing file for "${locale}"`);
      problems++;
      continue;
    }
    let keys;
    try {
      keys = read(path);
    } catch (error) {
      console.error(`✗ ${label} [${locale}]: ${error.message}`);
      problems++;
      continue;
    }
    for (const k of base) if (!keys.has(k)) { console.error(`✗ ${label} [${locale}] is missing "${k}"`); problems++; }
    for (const k of keys) if (!base.has(k)) { console.error(`✗ ${label} [${locale}] has extra key "${k}"`); problems++; }
  }
}

if (problems) {
  console.error(`\n${problems} problem(s) found.`);
  process.exit(1);
}
console.log(`✓ Messages and demo content in sync: ${[source, ...locales].join(", ")} (${pairs.length} files each)`);
