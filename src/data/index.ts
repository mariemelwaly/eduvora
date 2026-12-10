import "server-only";
import type { Locale } from "@/i18n/routing";
import type { Session } from "@/features/session/session";
import type { LearningDataSource } from "./LearningDataSource";
import { DemoDataSource } from "./demo/DemoDataSource";

/**
 * The ONLY place that decides where personal-space data comes from.
 * Pages and components must go through src/features/*, never import a data source directly.
 *
 * Security rule: a demo session can only ever get the read-only DemoDataSource.
 */
export function getDataSource(session: Exclude<Session, { kind: "anonymous" }>, locale: Locale): LearningDataSource {
  switch (session.kind) {
    case "demo":
      return new DemoDataSource(locale);
    case "user":
      // TODO(Member 3, Phase 2b): return new SupabaseDataSource(session.userId)
      throw new Error("Real accounts are not available yet (Supabase data source arrives in Phase 2b).");
  }
}
