// Try the PDF -> Gemini part WITHOUT the database.
// Run: npm run test:lessons -- path/to/file.pdf
import { readFile } from "node:fs/promises";
import { extractPdfText } from "../src/services/pdf.service";
import { generateLessons } from "../src/services/gemini.service";

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: npm run test:lessons -- path/to/file.pdf");

  const { text, pages, truncated } = await extractPdfText(await readFile(path));
  console.log(`Read ${pages} pages, ${text.length} characters${truncated ? " (truncated)" : ""}`);

  const plan = await generateLessons(text);
  for (const chapter of plan.chapters) {
    console.log(`\n# ${chapter.title}`);
    for (const concept of chapter.concepts) {
      console.log(`  - ${concept.title} (${concept.quiz.length} quiz questions)`);
    }
  }
  console.log("\nFull JSON of the first concept:");
  console.log(JSON.stringify(plan.chapters[0].concepts[0], null, 2));
}

main().catch((err) => {
  console.error("Failed:", err?.message ?? err);
  process.exitCode = 1;
});
