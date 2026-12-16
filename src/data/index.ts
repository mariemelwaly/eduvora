import "server-only";
import { apiConfigured } from "@/config/api";
import type { Locale } from "@/i18n/routing";
import type { Session } from "@/features/session/session";
import type { LearningDataSource } from "./LearningDataSource";
import { ApiDataSource } from "./api/ApiDataSource";
import { DemoDataSource } from "./demo/DemoDataSource";

/**
 * The ONLY place that decides where personal-space data comes from.
 * Pages and components must go through src/features/*, never import a data source directly.
 *
 *  - NEXT_PUBLIC_API_URL set → ApiDataSource: real courses and lessons from the EDUVORA backend.
 *    There are no user accounts yet, so every visitor sees the same backend courses.
 *  - not set → DemoDataSource: read-only sample data (fallback), clearly labelled.
 *
 * Security rule: a demo session can never reach a real *user account's* data. The backend has no
 * accounts yet; when Supabase auth arrives, "user" sessions get their own data source here.
 */
export function getDataSource(session: Exclude<Session, { kind: "anonymous" }>, locale: Locale): LearningDataSource {
  if (apiConfigured) return new ApiDataSource(locale);

  switch (session.kind) {
    case "demo":
      return new DemoDataSource(locale);
    case "user":
      // TODO(Member 3, Phase 2b): return new SupabaseDataSource(session.userId)
      throw new Error("Real accounts are not available yet (Supabase data source arrives in Phase 2b).");
  }
}
