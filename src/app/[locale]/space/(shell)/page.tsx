import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getCourses } from "@/features/courses/queries";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Card";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import {
  ContinueLearningCard,
  Greeting,
  ProgressSnapshot,
  QuickActions,
  RecentActivity,
  RecommendedNext,
} from "@/components/overview/OverviewCards";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overview");
  const space = await getTranslations("space.meta");
  return { title: space("title", { page: t("meta") }) };
}

/** Overview / My Space: a summary with quick access — each block links to its dedicated page. */
export default function OverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <OverviewBody />
    </Suspense>
  );
}

async function OverviewBody() {
  const courses = await getCourses();

  if (courses.length === 0) {
    const t = await getTranslations("overview.empty");
    return (
      <div className="grid gap-8">
        <Greeting />
        <EmptyState
          icon={<GeoGlyph kind="stack" color="butter" className="size-12" />}
          title={t("title")}
          body={t("body")}
          action={
            <ButtonLink href={routes.space.upload} arrow>
              {t("cta")}
            </ButtonLink>
          }
        />
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <Greeting />
      <div className="grid gap-5 lg:grid-cols-3">
        <ContinueLearningCard />
        <QuickActions />
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <ProgressSnapshot />
        <RecommendedNext />
        <RecentActivity />
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-5 w-1/3 max-w-xs" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        <div className="grid gap-3">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    </div>
  );
}
