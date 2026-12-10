import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  AccessibilitySection,
  DemoSection,
  LanguageSection,
  ProfileSection,
} from "@/components/settings/SettingsSections";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  const space = await getTranslations("space.meta");
  return { title: space("title", { page: t("meta") }) };
}

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-2" />
      <Suspense fallback={<Skeleton className="h-44 rounded-lg" />}>
        <ProfileSection />
      </Suspense>
      <LanguageSection />
      <AccessibilitySection />
      <Suspense fallback={null}>
        <DemoSection />
      </Suspense>
    </div>
  );
}
