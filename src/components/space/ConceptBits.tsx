import { getTranslations } from "next-intl/server";
import { GeoGlyph, type GlyphColor, type GlyphKind } from "@/components/ui/GeoGlyph";
import { StatusPill, type PillTone } from "@/components/ui/StatusPill";
import type { ConceptType, ConceptVerification, CourseStatus, MasteryStatus, PageRange } from "@/types/domain";

/*
 * Small shared renderers for domain values, so every page shows them identically.
 * The glyph per concept type matches the landing's "Adaptive learning" section.
 */

export const conceptGlyph: Record<ConceptType, { kind: GlyphKind; color: GlyphColor }> = {
  definition: { kind: "stack", color: "butter" },
  relationship: { kind: "diamond", color: "coral" },
  calculation: { kind: "cube", color: "sage" },
  procedure: { kind: "torus", color: "sage" },
  application: { kind: "sphere", color: "butter" },
};

export const masteryTone: Record<MasteryStatus, PillTone> = {
  not_started: "neutral",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};

export const masteryBar: Record<MasteryStatus, "forest" | "sage" | "butter" | "coral"> = {
  not_started: "forest",
  in_progress: "butter",
  mastered: "sage",
  needs_review: "coral",
};

const courseTone: Record<CourseStatus, PillTone> = { ready: "sage", processing: "butter", failed: "coral" };

export async function ConceptTypeTag({ type }: { type: ConceptType }) {
  const t = await getTranslations("space.conceptTypes");
  const g = conceptGlyph[type];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
      <GeoGlyph kind={g.kind} color={g.color} className="size-4" />
      {t(type)}
    </span>
  );
}

export async function MasteryPill({ status }: { status: MasteryStatus }) {
  const t = await getTranslations("space.mastery");
  return <StatusPill tone={masteryTone[status]}>{t(status)}</StatusPill>;
}

export async function CourseStatusPill({ status }: { status: CourseStatus }) {
  const t = await getTranslations("space.courseStatus");
  return <StatusPill tone={courseTone[status]}>{t(status)}</StatusPill>;
}

/**
 * "p. 12" / "pp. 12–14" in the right language, digits kept LTR. With the course's printed page
 * labels, a single page whose printed number differs says so: "p. 4 (printed 21)".
 */
export async function PageRef({ pages, labels }: { pages: PageRange; labels?: Record<string, string> }) {
  const t = await getTranslations("space");
  const printed = labels?.[String(pages.from)];
  const text =
    pages.from === pages.to
      ? printed && printed !== String(pages.from)
        ? t("pagePrinted", { page: String(pages.from), label: printed })
        : t("pageSingle", { page: String(pages.from) })
      : t("pageRange", { from: String(pages.from), to: String(pages.to) });
  return <bdi className="whitespace-nowrap">{text}</bdi>;
}

/** Shown only when a concept's generated content was NOT fully verified against the PDF. */
export async function VerificationPill({ status }: { status: ConceptVerification | undefined }) {
  if (!status || status === "verified") return null;
  const t = await getTranslations("courses.detail.check.status");
  return <StatusPill tone={status === "unverified" ? "coral" : "butter"}>{t(status)}</StatusPill>;
}

/** The "Sample data" label required on every demo progress element. */
export async function SampleLabel({ show }: { show: boolean }) {
  if (!show) return null;
  const t = await getTranslations("space.demo");
  return (
    <StatusPill tone="neutral" dot={false} className="border border-dashed border-forest/25 bg-transparent">
      {t("sample")}
    </StatusPill>
  );
}
