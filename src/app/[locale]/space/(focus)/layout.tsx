import type { ReactNode } from "react";
import { ClientMessages } from "@/i18n/ClientMessages";

/**
 * FOCUS MODE (Phase 3): lessons render here — no sidebar, no tab bar, only a slim top bar
 * (back to course · concept · step · source page). Lesson routes go under
 * ./courses/[courseId]/learn/[conceptId]/page.tsx.
 */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages namespaces={["common", "space"]}>
      <div className="min-h-dvh bg-cream">{children}</div>
    </ClientMessages>
  );
}
