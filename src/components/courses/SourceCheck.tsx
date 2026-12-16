import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import type { Course, CoverageReason } from "@/types/domain";

/*
 * "Checked against your PDF": what was verified, what was removed (rejected), what couldn't be
 * checked (unverified concepts), what couldn't be read (scans, pictures), and which parts of the
 * PDF did not become lessons — always with page numbers, never hidden.
 */

const listed: CoverageReason[] = ["toc", "cover", "not_analyzed", "no_concept", "exercise_no_answer", "exercise_unlinked"];

const pagesText = (pages: number[]) => {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const ranges: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    ranges.push(i === j ? `${sorted[i]}` : `${sorted[i]}–${sorted[j]}`);
    i = j;
  }
  return ranges.join(", ");
};

export async function SourceCheck({ course }: { course: Course }) {
  const g = course.analysis?.grounding;
  if (!g) return null; // courses analyzed before the check existed
  const t = await getTranslations("courses.detail.check");
  const coverage = (course.analysis?.coverage ?? []).filter((n) => listed.includes(n.reason));

  const rows: Array<{ tone: "ok" | "removed" | "warn"; text: string }> = [
    { tone: "ok", text: t("verified", { statements: g.statements.verified, questions: g.questions.verified }) },
  ];
  const rejected = g.statements.rejected + g.questions.rejected;
  if (rejected > 0) rows.push({ tone: "removed", text: t("rejected", { count: rejected }) });
  if (g.pageRefsCorrected > 0) rows.push({ tone: "ok", text: t("corrected", { count: g.pageRefsCorrected }) });
  if (g.unverifiedConcepts > 0) rows.push({ tone: "warn", text: t("unverified", { count: g.unverifiedConcepts }) });
  if (g.unreadablePages.length > 0) rows.push({ tone: "warn", text: t("unreadable", { pages: pagesText(g.unreadablePages), count: g.unreadablePages.length }) });
  if (g.figurePages.length > 0) rows.push({ tone: "warn", text: t("figures", { pages: pagesText(g.figurePages), count: g.figurePages.length }) });

  const marks = { ok: "bg-sage", removed: "bg-coral", warn: "bg-butter" };
  return (
    <Card aria-labelledby="source-check" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="source-check" className="font-display text-lg font-bold">
          {t("title")}
        </h2>
        <p className="text-sm text-ink-muted">{t("intro")}</p>
      </div>
      <ul className="grid gap-2 text-sm">
        {rows.map((r, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${marks[r.tone]}`} />
            <span>{r.text}</span>
          </li>
        ))}
      </ul>
      {coverage.length > 0 && (
        <div className="grid gap-2 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">{t("coverageTitle")}</h3>
          <ul className="grid gap-1.5 text-sm text-ink-muted">
            {coverage.map((n, i) => (
              <li key={i}>
                {t(`reason.${n.reason as "toc"}`)}
                {n.title && (
                  <>
                    {" "}
                    · <bdi className="font-medium text-forest">{n.title}</bdi>
                  </>
                )}
                {n.pages.length > 0 && <> · {t("pages", { pages: pagesText(n.pages), count: n.pages.length })}</>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
