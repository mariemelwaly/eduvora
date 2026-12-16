// Quick check that the Gemini API key and model work.
// Run: npm run test:gemini
import { ai } from "../src/lib/gemini";
import { env } from "../src/config/env";

async function main() {
  console.log(`Testing model: ${env.GEMINI_MODEL}`);
  const res = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: "Reply with exactly: Gemini works!",
  });
  console.log("Gemini says:", res.text?.trim());
}

main().catch((err) => {
  console.error("Gemini test failed:", err?.message ?? err);
  process.exitCode = 1;
});
