import { ThinkingLevel } from "@google/genai";
import { ai } from "../lib/gemini";
import { env } from "../config/env";
import { HttpError } from "../middleware/errorHandler";
import { buildLessonPrompt, buildSystemPrompt, type LessonLanguage } from "../prompts/lessonPrompt";
import { aiLessonPlanJsonSchema, aiLessonPlanSchema, type AiLessonPlan } from "../types/lesson";
import { AllModelsFailedError, modelChain, withModelFallback } from "./retry";

// Always tried last if everything else is busy (skipped if it's already in the list).
const LAST_OPTION_MODEL = "gemini-flash-lite-latest";

async function askGemini(model: string, text: string, timeoutMs: number, language?: LessonLanguage): Promise<AiLessonPlan> {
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
      // Our own retry rules (services/retry.ts) do the retries, so turn off the library's.
      httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } },
    },
  });

  const raw = response.text;
  if (!raw) throw new SyntaxError("Gemini returned an empty answer");

  // JSON.parse turns the text into an object; zod checks it has the right shape.
  return aiLessonPlanSchema.parse(JSON.parse(raw));
}

// language: write the lessons in this language (optional; default = same as the PDF).
export async function generateLessons(text: string, language?: LessonLanguage): Promise<AiLessonPlan> {
  const models = modelChain(env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL, LAST_OPTION_MODEL);
  console.log(`Gemini: generating lessons (models in order: ${models.join(" → ")})`);

  try {
    const result = await withModelFallback(models, (model, timeoutMs) => askGemini(model, text, timeoutMs, language));
    console.log(
      `Gemini: SUCCESS with ${result.model} after ${result.attempts} ${result.attempts === 1 ? "try" : "tries"} ` +
        `in ${(result.elapsedMs / 1000).toFixed(1)}s`,
    );
    return result.value;
  } catch (err) {
    console.error("Gemini: all models failed.", err instanceof AllModelsFailedError ? err.lastError : err);
    throw new HttpError(503, "ai_busy", "The AI is busy right now. Please try again in a minute.");
  }
}
