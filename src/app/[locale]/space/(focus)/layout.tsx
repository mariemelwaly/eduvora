import type { ReactNode } from "react";
import { ClientMessages } from "@/i18n/ClientMessages";

/**
 * FOCUS MODE: lessons render here — no sidebar, no tab bar, only a slim top bar
 * (back to course · concept · position · source page). See ./courses/[courseId]/learn/[conceptId].
 */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages namespaces={["common", "space", "lesson"]}>
      <div className="min-h-dvh bg-cream">{children}</div>
    </ClientMessages>
  );
}
