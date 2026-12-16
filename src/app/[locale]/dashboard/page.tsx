import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { routes } from "@/config/brand";

/** Old Phase 1 placeholder URL — the personal space now lives at /space. */
export default async function DashboardRedirect() {
  redirect({ href: routes.space.overview, locale: await getLocale() });
}
