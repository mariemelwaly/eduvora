import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getLearningContext } from "@/features/context";
import { getCourseWithProgress } from "@/features/courses/queries";
import { Skeleton } from "@/components/ui/Card";
import { CourseHeader, FailedCourse, ProcessingCourse, ReadyCourse } from "@/components/courses/CourseDetail";

type Props = PageProps<"/[locale]/space/courses/[courseId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseId } = await params;
  const data = await getCourseWithProgress(decodeURIComponent(courseId));
  const space = await getTranslations("space.meta");
  const courses = await getTranslations("courses");
  return { title: space("title", { page: data?.course.title ?? courses("meta") }) };
}

export default function CoursePage({ params }: Props) {
  return (
    <Suspense fallback={<CourseSkeleton />}>
      <CourseBody params={params} />
    </Suspense>
  );
}

async function CourseBody({ params }: Pick<Props, "params">) {
  const { courseId } = await params;
  // getCourse returns null for unknown ids AND for courses that aren't the user's: both are a 404.
  const [data, { isDemo }] = await Promise.all([getCourseWithProgress(decodeURIComponent(courseId)), getLearningContext()]);
  if (!data) notFound();
  const { course, progressByConcept } = data;

  return (
    <div className="grid gap-10">
      <CourseHeader course={course} />
      {course.status === "ready" && <ReadyCourse course={course} progressByConcept={progressByConcept} isDemo={isDemo} />}
      {course.status === "processing" && <ProcessingCourse course={course} isDemo={isDemo} />}
      {course.status === "failed" && <FailedCourse course={course} />}
    </div>
  );
}

function CourseSkeleton() {
  return (
    <div className="grid gap-10">
      <div className="grid gap-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-10 w-2/3 max-w-lg" />
        <Skeleton className="h-4 w-1/2 max-w-md" />
      </div>
      <Skeleton className="h-28 rounded-lg" />
      <Skeleton className="h-96 rounded-lg" />
    </div>
  );
}
