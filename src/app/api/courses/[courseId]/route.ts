import { getSession } from "@/features/session/session";
import { getStoredCourse } from "@/lib/store/workspaceStore";

/** GET /api/courses/:id — processing status, polled by the course page while analysis runs. */
export async function GET(_request: Request, ctx: RouteContext<"/api/courses/[courseId]">) {
  const session = await getSession();
  if (session.kind !== "demo" || !session.workspaceId) {
    return Response.json({ error: "no_session" }, { status: 401 });
  }
  const { courseId } = await ctx.params;
  const stored = await getStoredCourse(session.workspaceId, courseId);
  if (!stored) return Response.json({ error: "not_found" }, { status: 404 });
  const { status, processing, failure, analysis } = stored.course;
  return Response.json(
    { status, step: processing?.step ?? null, failure: failure ?? null, engine: analysis?.engine ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
