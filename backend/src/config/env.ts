import "dotenv/config";
import { z } from "zod";

// Describe every environment variable we need.
// If one is missing or wrong, the server stops at startup with a clear message.
const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  // One or more frontend URLs, separated by commas.
  FRONTEND_URL: z.string().default("http://localhost:3000"),

  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  GEMINI_MODEL: z.string().default("gemini-flash-latest"),
  // Used automatically when the main model is overloaded.
  GEMINI_FALLBACK_MODEL: z.string().default("gemini-flash-lite-latest"),

  SUPABASE_URL: z.string().url("SUPABASE_URL must be a URL"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
  SUPABASE_BUCKET: z.string().default("pdfs"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
