#!/usr/bin/env node
/**
 * Verifies every locale has exactly the same message keys as English (the source of truth).
 * Usage: npm run i18n:check
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "messages");
const source = "en";
const locales = readdirSync(root).filter((d) => d !== source);

function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === "object"
      ? flatten(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

let problems = 0;
for (const file of readdirSync(join(root, source))) {
  const base = new Set(flatten(JSON.parse(readFileSync(join(root, source, file), "utf8"))));
  for (const locale of locales) {
    let keys;
    try {
      keys = new Set(flatten(JSON.parse(readFileSync(join(root, locale, file), "utf8"))));
    } catch (error) {
      console.error(`✗ ${locale}/${file}: ${error.message}`);
      problems++;
      continue;
    }
    for (const k of base) if (!keys.has(k)) { console.error(`✗ ${locale}/${file} is missing "${k}"`); problems++; }
    for (const k of keys) if (!base.has(k)) { console.error(`✗ ${locale}/${file} has extra key "${k}"`); problems++; }
  }
}

if (problems) {
  console.error(`\n${problems} problem(s) found.`);
  process.exit(1);
}
console.log(`✓ Messages in sync: ${[source, ...locales].join(", ")}`);
