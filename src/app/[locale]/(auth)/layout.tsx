import { getTranslations } from "next-intl/server";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Logo } from "@/components/layout/Logo";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { routes } from "@/config/brand";
import { ClientMessages } from "@/i18n/ClientMessages";
import { Link } from "@/i18n/navigation";

/** Two-panel layout for the (design-only) account screens. */
export default async function AuthLayout({ children }: LayoutProps<"/[locale]">) {
  const t = await getTranslations("auth");
  const brand = await getTranslations("common.brand");

  return (
    <ClientMessages namespaces={["common", "auth"]}>
      <div className="grid min-h-dvh gap-3 p-2 sm:p-3 lg:grid-cols-2">
        <div className="flex flex-col px-3 py-4 sm:px-8 sm:py-6">
          <div className="flex items-center justify-between gap-4">
            <Link href={routes.home} aria-label={brand("home")} className="rounded-lg">
              <Logo />
            </Link>
            <LanguageSwitcher />
          </div>

          <main id="main" className="mx-auto grid w-full max-w-md flex-1 content-center py-12">
            {children}
          </main>

          <Link
            href={routes.home}
            className="inline-flex w-fit items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-forest"
          >
            <ArrowIcon direction="back" />
            {t("backHome")}
          </Link>
        </div>
        <AuthPanel />
      </div>
    </ClientMessages>
  );
}
