// Try the PDF -> Gemini part WITHOUT the database.
// Run: npm run test:lessons -- path/to/file.pdf [en|fr|ar]
import { readFile } from "node:fs/promises";
import { extractPdf } from "../src/services/pdf.service";
import { generateLessons } from "../src/services/gemini.service";
import { cleanPlan } from "../src/services/lessonCleaner";
import { LESSON_LANGUAGES, type LessonLanguage } from "../src/prompts/lessonPrompt";

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: npm run test:lessons -- path/to/file.pdf [en|fr|ar]");
  const lang = process.argv[3];
  const language = lang && lang in LESSON_LANGUAGES ? (lang as LessonLanguage) : undefined;

  const pdf = await extractPdf(await readFile(path));
  console.log(`Read ${pdf.pageCount} pages, ${pdf.chars} characters${pdf.truncated ? " (truncated)" : ""}`);

  const plan = cleanPlan(await generateLessons(pdf.text, language), pdf.pages);
  for (const chapter of plan.chapters) {
    console.log(`\n# ${chapter.title} (pages ${chapter.pages?.from ?? "?"}-${chapter.pages?.to ?? "?"})`);
    for (const c of chapter.concepts) {
      const activity = c.lesson.activity ? c.lesson.activity.kind : "NO ACTIVITY";
      const source = c.lesson.source ? `quote found on p. ${c.lesson.source.pages.from}` : "quote NOT found";
      console.log(`  - ${c.title} [${c.type}, ${activity}, ${c.quiz.length} questions, ${source}]`);
    }
  }
  console.log("\nFull JSON of the first concept:");
  console.log(JSON.stringify(plan.chapters[0].concepts[0], null, 2));
}

main().catch((err) => {
  console.error("Failed:", err?.message ?? err);
  process.exitCode = 1;
});
