import { getLocale, getTranslations } from "next-intl/server";
import { getLearningContext } from "@/features/context";
import { leaveDemo } from "@/features/session/actions";
import { AccountMenu } from "./AccountMenu";

/*
 * The only shell parts that depend on the session. They read cookies, so the layout renders
 * them inside <Suspense>; everything else in the shell is static and prerendered.
 */

export async function AccountArea({ placement }: { placement?: "up" | "down" }) {
  const { source, isDemo } = await getLearningContext();
  const profile = await source.getProfile();
  return <AccountMenu displayName={profile.displayName} isDemo={isDemo} placement={placement} />;
}

export async function DemoBanner() {
  const { isDemo } = await getLearningContext();
  if (!isDemo) return null;
  const t = await getTranslations("space.demo");
  const locale = await getLocale();

  return (
    <div role="note" className="border-b border-butter bg-butter-wash">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-2.5 text-sm sm:px-8 lg:px-12">
        <p className="flex items-center gap-2.5">
          <span className="rounded-full bg-forest px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-butter">{t("badge")}</span>
          <span>{t("banner")}</span>
        </p>
        <form action={leaveDemo}>
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="font-semibold underline underline-offset-4 hover:no-underline">
            {t("leave")}
          </button>
        </form>
      </div>
    </div>
  );
}
