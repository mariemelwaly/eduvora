import { ai } from "../lib/gemini";
import { env } from "../config/env";
import { HttpError } from "../middleware/errorHandler";
import { LESSON_SYSTEM_PROMPT, buildLessonPrompt } from "../prompts/lessonPrompt";
import { aiLessonPlanJsonSchema, aiLessonPlanSchema, type AiLessonPlan } from "../types/lesson";

// Which model to use on each try: the main one twice, then the backup model twice.
// (The free tier is often "overloaded" for a few seconds, so retrying helps a lot.)
function modelForAttempt(attempt: number): string {
  return attempt < 2 ? env.GEMINI_MODEL : env.GEMINI_FALLBACK_MODEL;
}
const MAX_ATTEMPTS = 4;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Errors worth retrying: busy/overloaded (429, 500, 503, 504), network problems,
// or Gemini returning JSON that does not match our shape.
function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (typeof status === "number") return [429, 500, 502, 503, 504].includes(status);
  return true;
}

async function askGemini(model: string, text: string): Promise<AiLessonPlan> {
  const response = await ai.models.generateContent({
    model,
    contents: buildLessonPrompt(text),
    config: {
      systemInstruction: LESSON_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema: aiLessonPlanJsonSchema,
      temperature: 0.4,
    },
  });

  const raw = response.text;
  if (!raw) throw new Error("Gemini returned an empty answer");

  // JSON.parse turns the text into an object; zod checks it has the right shape.
  return aiLessonPlanSchema.parse(JSON.parse(raw));
}

export async function generateLessons(text: string): Promise<AiLessonPlan> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const model = modelForAttempt(attempt);
    try {
      const started = Date.now();
      const plan = await askGemini(model, text);
      console.log(`Gemini (${model}) answered in ${((Date.now() - started) / 1000).toFixed(1)}s`);
      return plan;
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message.slice(0, 150) : String(err);
      console.warn(`Gemini attempt ${attempt + 1}/${MAX_ATTEMPTS} with ${model} failed: ${message}`);
      if (!isRetryable(err)) break;
      if (attempt < MAX_ATTEMPTS - 1) await sleep(2000 * (attempt + 1)); // wait 2s, 4s, 6s
    }
  }

  console.error("Gemini failed:", lastError);
  throw new HttpError(503, "The AI is busy right now. Please try again in a minute.");
}
