import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { getLearningContext } from "@/features/context";
import { leaveDemo } from "@/features/session/actions";
import { routing } from "@/i18n/routing";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { buttonClasses } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { StatusPill } from "@/components/ui/StatusPill";
import { Toggle } from "@/components/ui/Toggle";
import { SpaceIcon } from "@/components/space/SpaceIcon";

/*
 * Phase 2a: no account exists, so nothing here can be saved. Editable controls are shown
 * disabled with "Available with your account". Only the interface language works (it is a
 * URL/locale change, not stored data). Account settings arrive with Supabase (Member 3).
 */

async function Unavailable() {
  const t = await getTranslations("settings");
  return (
    <StatusPill tone="neutral" dot={false} className="border border-dashed border-forest/25 bg-transparent">
      {t("unavailable")}
    </StatusPill>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="border-t border-line py-5 first:border-t-0 first:pt-0 last:pb-0">{children}</div>;
}

export async function ProfileSection() {
  const t = await getTranslations("settings.profile");
  const { source, isDemo } = await getLearningContext();
  const profile = await source.getProfile();

  return (
    <Card aria-labelledby="profile-title">
      <CardHeader id="profile-title" title={t("title")} action={isDemo ? <Unavailable /> : undefined} />
      <fieldset disabled={isDemo} className="grid min-w-0 gap-5 sm:grid-cols-2">
        <Field label={t("name")}>
          {(ids) => <TextInput id={ids.id} aria-describedby={ids.describedBy} defaultValue={profile.displayName} />}
        </Field>
        <Field label={t("email")}>
          {(ids) => (
            <TextInput id={ids.id} type="email" aria-describedby={ids.describedBy} placeholder={isDemo ? t("emailDemo") : ""} />
          )}
        </Field>
      </fieldset>
    </Card>
  );
}

export async function LanguageSection() {
  const t = await getTranslations("settings");
  const languages = await getTranslations("space.languages");
  const locale = await getLocale();

  return (
    <Card aria-labelledby="language-title">
      <CardHeader id="language-title" title={t("language.title")} />
      <Row>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid gap-1">
            <p id="interface-language" className="font-semibold">
              {t("language.interface")}
            </p>
            <p className="text-sm text-ink-muted">{t("language.interfaceHint")}</p>
          </div>
          <LanguageSwitcher />
        </div>
      </Row>
      <Row>
        <div className="grid gap-3">
          <Unavailable />
          <Field label={t("language.learning")} hint={t("language.learningHint")}>
            {(ids) => (
              <Select id={ids.id} aria-describedby={ids.describedBy} defaultValue={locale} disabled>
                {routing.locales.map((l) => (
                  <option key={l} value={l}>
                    {languages(l)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </Row>
    </Card>
  );
}

export async function AccessibilitySection() {
  const t = await getTranslations("settings");
  const toggles = [
    { key: "reduceMotion", hint: "reduceMotionHint" },
    { key: "threeD", hint: "threeDHint" },
  ] as const;

  return (
    <Card aria-labelledby="a11y-title">
      <CardHeader id="a11y-title" title={t("accessibility.title")} action={<Unavailable />} />
      {toggles.map((item) => (
        <Row key={item.key}>
          <div className="flex items-center justify-between gap-6">
            <div className="grid gap-1">
              <p id={`toggle-${item.key}`} className="font-semibold">
                {t(`accessibility.${item.key}`)}
              </p>
              <p id={`toggle-${item.key}-hint`} className="text-sm text-ink-muted">
                {t(`accessibility.${item.hint}`)}
              </p>
            </div>
            <Toggle
              checked={item.key === "threeD"}
              disabled
              labelledBy={`toggle-${item.key}`}
              describedBy={`toggle-${item.key}-hint`}
            />
          </div>
        </Row>
      ))}
    </Card>
  );
}

export async function DemoSection() {
  const { isDemo } = await getLearningContext();
  if (!isDemo) return null;
  const t = await getTranslations("settings.demo");
  const locale = await getLocale();

  return (
    <section aria-labelledby="demo-title" className="grid gap-4 rounded-lg border border-butter bg-butter-wash p-6 sm:p-7">
      <h2 id="demo-title" className="font-display text-lg font-bold">
        {t("title")}
      </h2>
      <p className="max-w-2xl text-sm">{t("body")}</p>
      <form action={leaveDemo}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className={buttonClasses({ variant: "primary" })}>
          <SpaceIcon name="leave" />
          {t("leave")}
        </button>
      </form>
    </section>
  );
}
