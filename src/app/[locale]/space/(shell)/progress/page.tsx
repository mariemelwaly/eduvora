import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  ConceptGroups,
  NextActivity,
  ProgressByCourse,
  ProgressSummaryRow,
  RecentAttempts,
} from "@/components/progress/ProgressSections";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("progress");
  const space = await getTranslations("space.meta");
  return { title: space("title", { page: t("meta") }) };
}

export default async function ProgressPage() {
  const t = await getTranslations("progress");
  return (
    <div className="grid gap-8">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Suspense fallback={<ProgressSkeleton />}>
        <div className="grid gap-10">
          <ProgressSummaryRow />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <ProgressByCourse />
            <NextActivity />
          </div>
          <ConceptGroups />
          <RecentAttempts />
        </div>
      </Suspense>
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="grid gap-10">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-56 rounded-lg" />
        <Skeleton className="h-56 rounded-lg" />
      </div>
      <Skeleton className="h-96 rounded-lg" />
    </div>
  );
}
