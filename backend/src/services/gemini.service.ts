import { ThinkingLevel } from "@google/genai";
import { ai } from "../lib/gemini";
import { env } from "../config/env";
import { HttpError } from "../middleware/errorHandler";
import { buildLessonPrompt, buildSystemPrompt, type LessonLanguage } from "../prompts/lessonPrompt";
import { aiLessonPlanJsonSchema, aiLessonPlanSchema, type AiLessonPlan } from "../types/lesson";

// Which model to use on each try: main, backup, main, backup.
// (The free tier is often "overloaded", so switching models helps a lot.)
function modelForAttempt(attempt: number): string {
  return attempt % 2 === 0 ? env.GEMINI_MODEL : env.GEMINI_FALLBACK_MODEL;
}
const MAX_ATTEMPTS = 4;

// Give up on one try after this long, and move on to the next try.
// Without this, an overloaded model can keep us waiting for many minutes.
const ATTEMPT_TIMEOUT_MS = 75_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Errors worth retrying: busy/overloaded (429, 500, 503, 504), network problems,
// or Gemini returning JSON that does not match our shape.
function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (typeof status === "number") return [429, 500, 502, 503, 504].includes(status);
  return true;
}

async function askGemini(model: string, text: string, language?: LessonLanguage): Promise<AiLessonPlan> {
  const response = await ai.models.generateContent({
    model,
    contents: buildLessonPrompt(text),
    config: {
      systemInstruction: buildSystemPrompt(language),
      responseMimeType: "application/json",
      responseJsonSchema: aiLessonPlanJsonSchema,
      temperature: 0.4,
      // Less "thinking" = much faster answers; summaries and quizzes don't need deep reasoning.
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      // Our own loop does the retries, so turn off the library's built-in retries.
      httpOptions: { timeout: ATTEMPT_TIMEOUT_MS, retryOptions: { attempts: 1 } },
    },
  });

  const raw = response.text;
  if (!raw) throw new Error("Gemini returned an empty answer");

  // JSON.parse turns the text into an object; zod checks it has the right shape.
  return aiLessonPlanSchema.parse(JSON.parse(raw));
}

// language: write the lessons in this language (optional; default = same as the PDF).
export async function generateLessons(text: string, language?: LessonLanguage): Promise<AiLessonPlan> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const model = modelForAttempt(attempt);
    try {
      const started = Date.now();
      const plan = await askGemini(model, text, language);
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
  throw new HttpError(503, "ai_busy", "The AI is busy right now. Please try again in a minute.");
}
