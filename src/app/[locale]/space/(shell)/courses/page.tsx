import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { routes } from "@/config/brand";
import { getLearningContext } from "@/features/context";
import { getCourses } from "@/features/courses/queries";
import { CourseLibrary } from "@/components/courses/CourseLibrary";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Card";
import { GeoGlyph } from "@/components/ui/GeoGlyph";
import { PageHeader } from "@/components/ui/PageHeader";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("courses");
  const space = await getTranslations("space.meta");
  return { title: space("title", { page: t("meta") }) };
}

export default async function CoursesPage() {
  const t = await getTranslations("courses");
  const nav = await getTranslations("space.nav");
  return (
    <div className="grid gap-8">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <ButtonLink href={routes.space.upload} variant="accent">
            {nav("upload")}
          </ButtonLink>
        }
      />
      <Suspense fallback={<LibrarySkeleton />}>
        <Library />
      </Suspense>
    </div>
  );
}

async function Library() {
  const [courses, { isDemo }, format] = await Promise.all([getCourses(), getLearningContext(), getFormatter()]);

  if (courses.length === 0) {
    const t = await getTranslations("courses.empty");
    return (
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
    );
  }

  const items = courses.map((c) => ({ ...c, addedLabel: format.dateTime(new Date(c.createdAt), "short") }));
  return <CourseLibrary courses={items} isDemo={isDemo} />;
}

function LibrarySkeleton() {
  return (
    <div className="grid gap-6">
      <Skeleton className="h-[4.5rem] w-full" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
