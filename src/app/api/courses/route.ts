import { after } from "next/server";
import { hasLocale } from "next-intl";
import { validateCourseFile } from "@/features/upload/rules";
import { getSession } from "@/features/session/session";
import { routing } from "@/i18n/routing";
import { processCourse } from "@/lib/pipeline/processCourse";
import { newCourseId, putCourse, saveUploadedPdf, updateLearningState } from "@/lib/store/workspaceStore";

/** Analysis (AI calls included) runs after the response, within this limit. */
export const maxDuration = 300;

/**
 * POST /api/courses — multipart form: file (PDF), title, language.
 * Validates again on the server, stores the PDF, answers 202 with the course id at once,
 * then runs the analysis pipeline in the background.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (session.kind !== "demo" || !session.workspaceId) {
    return Response.json({ error: "no_session" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid_form" }, { status: 400 });
  }
  const file = form.get("file");
  const title = String(form.get("title") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const language = String(form.get("language") ?? "");
  if (!(file instanceof File) || !title || !hasLocale(routing.locales, language)) {
    return Response.json({ error: "invalid_form" }, { status: 400 });
  }

  const problem = validateCourseFile(file);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Check the content too, not just the name: every PDF starts with "%PDF-".
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
    return Response.json({ error: "not_pdf" }, { status: 400 });
  }

  const workspaceId = session.workspaceId;
  const courseId = newCourseId();
  const now = new Date().toISOString();
  await saveUploadedPdf(workspaceId, courseId, bytes);
  await putCourse(workspaceId, {
    lessons: {},
    course: {
      id: courseId,
      title,
      learningLanguage: language,
      status: "processing",
      sourceFileName: file.name.slice(0, 200),
      pageCount: null,
      chapterCount: 0,
      conceptCount: 0,
      masteredConceptCount: 0,
      createdAt: now,
      lastStudiedAt: null,
      processing: { jobId: courseId, step: "uploading" },
      chapters: [],
    },
  });
  await updateLearningState(workspaceId, (state) => ({
    state: { ...state, activity: [{ id: crypto.randomUUID(), type: "course_added" as const, courseId, occurredAt: now }, ...state.activity] },
    result: null,
  }));

  after(() => processCourse(workspaceId, courseId, title, language));

  return Response.json({ courseId }, { status: 202 });
}
