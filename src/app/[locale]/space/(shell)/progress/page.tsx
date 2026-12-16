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
import { LocalProgressView } from "@/components/progress/LocalProgressView";
import { getLearningContext } from "@/features/context";
import { getLocalProgressCourses } from "@/features/progress/queries";
import { ClientMessages } from "@/i18n/ClientMessages";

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
        <ProgressContent />
      </Suspense>
    </div>
  );
}

/**
 * Demo → the sample progress (server). Real backend → progress from THIS browser's quiz results
 * (the backend doesn't track progress yet), the same results the Learning World shows.
 */
async function ProgressContent() {
  const { isDemo } = await getLearningContext();

  if (!isDemo) {
    const courses = await getLocalProgressCourses();
    return (
      <ClientMessages namespaces={["space", "progress"]}>
        <LocalProgressView courses={courses} />
      </ClientMessages>
    );
  }

  return (
    <div className="grid gap-10">
      <ProgressSummaryRow />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ProgressByCourse />
        <NextActivity />
      </div>
      <ConceptGroups />
      <RecentAttempts />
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
