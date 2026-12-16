import type { ReactNode } from "react";
import { ClientMessages } from "@/i18n/ClientMessages";

/**
 * FOCUS MODE: the Learning World and lessons render here — no sidebar, no tab bar,
 * only a slim top bar (FocusTopBar). Routes:
 *   ./courses/[courseId]/world               the 3D Learning World of a course
 *   ./courses/[courseId]/learn/[conceptId]   one concept's lesson + quiz
 */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages namespaces={["common", "space", "lesson"]}>
      <div className="min-h-dvh bg-cream">{children}</div>
    </ClientMessages>
  );
}
