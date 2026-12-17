import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { InfoIcon, Notice } from "@/components/ui/Notice";
import { routing } from "@/i18n/routing";
import { DemoAccessCard } from "./DemoAccessCard";

type Mode = "signIn" | "signUp";

/**
 * DESIGN-ONLY account form. Real authentication doesn't exist yet (Supabase, Phase 2b), so the
 * whole fieldset is disabled and a notice explains why. No credentials are collected or sent.
 * The guest access card is shown first, because it is the only working way in for now.
 */
export async function AuthForm({ mode }: { mode: Mode }) {
  const t = await getTranslations("auth");
  const languages = await getTranslations("space.languages");
  const m = mode === "signIn" ? "signIn" : "signUp";
  const switchHref = mode === "signIn" ? "/sign-up" : "/sign-in";

  return (
    <div className="grid gap-8">
      <header className="grid gap-2">
        <h1 className="text-display-md">{t(`${m}.title`)}</h1>
        <p className="text-ink-muted">{t(`${m}.subtitle`)}</p>
      </header>

      <DemoAccessCard />

      <div className="flex items-center gap-4 text-xs font-semibold tracking-[0.16em] text-ink-muted uppercase">
        <span aria-hidden className="h-px flex-1 bg-line" />
        {t("or")}
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div>

      <Notice tone="warning" icon={<InfoIcon />}>
        {t("unavailable")}
      </Notice>

      <form className="grid gap-5">
        <fieldset disabled className="grid min-w-0 gap-5">
          {mode === "signUp" && (
            <Field label={t("signUp.name")}>
              {(ids) => <TextInput id={ids.id} name="name" autoComplete="name" aria-describedby={ids.describedBy} />}
            </Field>
          )}
          <Field label={t(`${m}.email`)}>
            {(ids) => (
              <TextInput id={ids.id} name="email" type="email" autoComplete="email" aria-describedby={ids.describedBy} />
            )}
          </Field>
          <Field label={t(`${m}.password`)} hint={mode === "signUp" ? t("signUp.passwordHint") : undefined}>
            {(ids) => (
              <TextInput
                id={ids.id}
                name="password"
                type="password"
                autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                aria-describedby={ids.describedBy}
              />
            )}
          </Field>
          {mode === "signUp" && (
            <Field label={t("signUp.language")}>
              {(ids) => (
                <Select id={ids.id} name="learningLanguage" aria-describedby={ids.describedBy} defaultValue="en">
                  {routing.locales.map((l) => (
                    <option key={l} value={l}>
                      {languages(l)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <button type="submit" className={buttonClasses({ size: "lg", className: "w-full" })}>
            {t(`${m}.submit`)}
          </button>
        </fieldset>
      </form>

      <p className="text-center text-sm text-ink-muted">
        {t(`${m}.switchPrompt`)}{" "}
        <Link href={switchHref} className="font-semibold text-forest underline-offset-4 hover:underline">
          {t(`${m}.switchLink`)}
        </Link>
      </p>
    </div>
  );
}