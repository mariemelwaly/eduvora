import "server-only";
import { GoogleGenAI } from "@google/genai";
import { runAnalysis, type AskJson } from "./analysisSpec";
import type { AnalysisInput, AnalysisResult, OnStep } from "./types";

/*
 * AI ANALYSIS with Google Gemini (Interactions API, structured JSON output).
 * The prompts, schemas, flow and validation live in analysisSpec.ts; this file only calls the API.
 */

const MODEL = process.env.EDUVORA_GEMINI_MODEL || "gemini-4-hydrogen";
const TIMEOUT_MS = 180_000;

/** True when the server has a Gemini key and AI wasn't switched off (EDUVORA_AI=local). */
export function isGeminiConfigured() {
  if (process.env.EDUVORA_AI === "local") return false;
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient() {
  // Pass the key explicitly: the SDK would otherwise prefer GOOGLE_API_KEY when both are set.
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const askGemini: AskJson = async <T,>(system: string, user: string, schema: Record<string, unknown>) => {
  const interaction = await getClient().interactions.create(
    {
      model: MODEL,
      system_instruction: system,
      input: user,
      response_format: { type: "text", mime_type: "application/json", schema },
      generation_config: { thinking_level: "medium", max_output_tokens: 16000 },
      // Don't keep the course text on Google's side as a retrievable interaction.
      store: false,
    },
    { timeout_ms: TIMEOUT_MS },
  );
  if (interaction.status !== "completed") {
    const reason = interaction.errors?.map((e) => e.message ?? e.code).join("; ");
    throw new Error(`Gemini interaction ${interaction.status}${reason ? `: ${reason}` : ""}`);
  }
  if (!interaction.output_text) throw new Error("Gemini returned no text");
  return JSON.parse(interaction.output_text) as T;
};

export function analyzeWithGemini(input: AnalysisInput, onStep: OnStep): Promise<AnalysisResult> {
  return runAnalysis(input, onStep, askGemini, "gemini");
}
