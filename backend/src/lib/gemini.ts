import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env";

// One shared Gemini client for the whole app.
// We use the "v1beta" API because aliases like "gemini-flash-latest"
// and JSON-schema output are available there.
export const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
  httpOptions: { apiVersion: "v1beta" },
});
