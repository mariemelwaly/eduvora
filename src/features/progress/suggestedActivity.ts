import type { ActivityKind, ConceptType, MasteryStatus } from "@/types/domain";

/**
 * DRAFT mapping (see docs/CONTRACTS.md §5): which activity suits a concept.
 * Used only to label the "suggested activity" in Phase 2a. Member 2/3 to confirm before Phase 3.
 */
const byType: Record<ConceptType, ActivityKind> = {
  definition: "visual_cards",
  relationship: "concept_map",
  calculation: "step_exercise",
  procedure: "simulation",
  application: "scenario",
};

export function suggestedActivity(type: ConceptType | null, status: MasteryStatus | undefined): ActivityKind {
  // A concept that is almost there gets a challenge to confirm mastery.
  if (status === "in_progress") return "challenge";
  // Unknown type (backend concepts aren't classified yet): their lesson is a quiz, i.e. a challenge.
  if (!type) return "challenge";
  return byType[type];
}
