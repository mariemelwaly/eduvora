/**
 * Lets plain Node import the app's server modules (TypeScript, "@/…" paths, "server-only")
 * without Next.js — used by the PDF evaluation. Dev tool only; uses the project's own `typescript`.
 *   node --import ./scripts/eval/ts-loader.mjs …
 */
import { readFileSync, statSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../../", import.meta.url);
const src = new URL("src/", root);
const ts = createRequire(root)("typescript");

function withExtension(url) {
  for (const candidate of ["", ".ts", ".tsx", "/index.ts"]) {
    const u = new URL(url.href + candidate);
    if (statSync(u, { throwIfNoEntry: false })?.isFile()) return u.href;
  }
  return url.href;
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export{}", shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: withExtension(new URL(specifier.slice(2), src)), shortCircuit: true };
    if (specifier.startsWith(".") && context.parentURL?.match(/\.tsx?$/)) {
      return { url: withExtension(new URL(specifier, context.parentURL)), shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (/\.tsx?$/.test(url)) {
      const file = fileURLToPath(url);
      const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
        fileName: file,
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
      });
      return { format: "module", source: outputText, shortCircuit: true };
    }
    return next(url, context);
  },
});

export const projectRoot = fileURLToPath(root);
export const toUrl = (path) => pathToFileURL(path).href;
