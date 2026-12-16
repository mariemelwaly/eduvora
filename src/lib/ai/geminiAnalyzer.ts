import "server-only";
import { GoogleGenAI } from "@google/genai";
import { runAnalysis, type AskJson } from "./analysisSpec";
import type { AnalysisInput, AnalysisResult, OnStep } from "./types";

/*
 * AI ANALYSIS with Google Gemini (Interactions API, structured JSON output).
 * The prompts, schemas, flow and validation live in analysisSpec.ts; this file only calls the API.
 */

const MODEL = process.env.EDUVORA_GEMINI_MODEL || "gemini-4-hydrogen";
/**
 * Deadline for one request INCLUDING its retry. The analysis makes two rounds of requests (outline,
 * then lessons in parallel), so a hanging API reaches the offline fallback after 150 s at worst:
 * well inside the route's maxDuration (300 s) and the 10-minute stale-job limit.
 */
const REQUEST_DEADLINE_MS = 75_000;
/** One quick retry for brief hiccups. The SDK default is 4 retries, each with a fresh timeout. */
const RETRIES = {
  strategy: "attempt-count-backoff" as const,
  maxRetries: 1,
  retryConnectionErrors: true,
  backoff: { initialInterval: 1_000, maxInterval: 3_000, exponent: 2, maxElapsedTime: 10_000 },
};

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

const askGemini: AskJson = async <T,>(system: string, user: string, schema: Record<string, unknown>, attachment?: { pdf: Uint8Array }) => {
  const interaction = await getClient().interactions.create(
    {
      model: MODEL,
      system_instruction: system,
      // With pictures or scans, the PDF itself goes along (Gemini reads PDFs natively).
      input: attachment
        ? [
            { type: "document", mime_type: "application/pdf", data: Buffer.from(attachment.pdf).toString("base64") },
            { type: "text", text: user },
          ]
        : user,
      response_format: { type: "text", mime_type: "application/json", schema },
      generation_config: { thinking_level: "medium", max_output_tokens: 16000 },
      // Don't keep the course text on Google's side as a retrievable interaction.
      store: false,
    },
    // A signal, not `timeout_ms`: the SDK applies `timeout_ms` to each attempt separately.
    { signal: AbortSignal.timeout(REQUEST_DEADLINE_MS), retries: RETRIES },
  );
  if (interaction.status !== "completed") {
    const reason = interaction.errors?.map((e) => e.message ?? e.code).join("; ");
    throw new Error(`Gemini interaction ${interaction.status}${reason ? `: ${reason}` : ""}`);
  }
  if (!interaction.output_text) throw new Error("Gemini returned no text");
  return JSON.parse(interaction.output_text) as T;
};

export function analyzeWithGemini(input: AnalysisInput, onStep: OnStep, pdf?: Uint8Array): Promise<AnalysisResult> {
  return runAnalysis(input, onStep, askGemini, "gemini", pdf);
}
