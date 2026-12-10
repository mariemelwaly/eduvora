import { Suspense } from "react";
import { DemoBanner } from "@/components/space/SessionParts";
import { SpaceTabBar, SpaceTopBar } from "@/components/space/SpaceMobileNav";
import { SpaceSidebar } from "@/components/space/SpaceSidebar";
import { ClientMessages } from "@/i18n/ClientMessages";

/**
 * Personal learning space shell. Static and prerendered (navigation, labels);
 * session-dependent pieces (demo banner, account) stream in behind <Suspense>.
 * Access control: the proxy redirects visitors without a session, and every data read
 * goes through requireSession() on the server.
 */
export default function SpaceShellLayout({ children }: LayoutProps<"/[locale]/space">) {
  return (
    <ClientMessages namespaces={["common", "space", "courses", "upload"]}>
      <div className="min-h-dvh bg-cream lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        <SpaceSidebar />
        <div className="flex min-h-dvh min-w-0 flex-col">
          <Suspense fallback={null}>
            <DemoBanner />
          </Suspense>
          <SpaceTopBar />
          <main id="main" className="flex-1 px-5 pt-8 pb-32 sm:px-8 lg:px-12 lg:pt-12 lg:pb-16">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </main>
        </div>
        <SpaceTabBar />
      </div>
    </ClientMessages>
  );
}
