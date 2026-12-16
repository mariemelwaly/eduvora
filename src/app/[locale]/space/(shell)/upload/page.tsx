import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { processingSteps } from "@/types/domain";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { UploadForm } from "@/components/upload/UploadForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("upload");
  const space = await getTranslations("space.meta");
  return { title: space("title", { page: t("meta") }) };
}

/** Static page: no session data needed (the proxy already requires a session for /space). */
export default async function UploadPage() {
  const t = await getTranslations("upload");

  return (
    <div className="grid gap-8">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <UploadForm />
        <Card aria-labelledby="pipeline-title" className="lg:sticky lg:top-8">
          <CardHeader id="pipeline-title" title={t("pipeline.title")} />
          <p className="mb-5 text-sm text-ink-muted">{t("pipeline.intro")}</p>
          <ol className="grid gap-4">
            {processingSteps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span
                  aria-hidden
                  className="grid size-7 shrink-0 place-items-center rounded-full border border-line font-display text-xs font-bold"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5 text-sm">{t(`pipeline.steps.${step}`)}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
