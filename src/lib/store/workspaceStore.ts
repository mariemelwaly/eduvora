import "server-only";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { WORKSPACE_ID_PATTERN } from "@/features/session/constants";
import type {
  ActivityEvent,
  Attempt,
  ConceptProgress,
  Course,
  ID,
  Lesson,
  ProcessingErrorCode,
  ProcessingStep,
} from "@/types/domain";

/*
 * MVP storage for demo workspaces: JSON files on the server's disk.
 *
 *   <EDUVORA_DATA_DIR or .data>/workspaces/<workspaceId>/
 *     courses/<courseId>.json   course structure + generated lessons
 *     courses/<courseId>.pdf    the uploaded file
 *     learning.json             progress, attempts, activity, answers
 *
 * Good for a single self-hosted server (hackathon demo). Not for serverless hosting, where the
 * disk is ephemeral: replace with a database (Supabase) behind the same functions.
 */

// Runtime-only path: keep the bundler from tracing the whole project into the server output.
const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.EDUVORA_DATA_DIR ?? ".data");

/** A processing job that hasn't moved for this long is considered dead (server restarted, crash). */
const STALE_JOB_MS = 10 * 60 * 1000;

export type StoredCourse = {
  course: Course;
  lessons: Record<ID, Lesson>;
  /** ISO time of the last pipeline update; used to detect dead jobs. */
  updatedAt: string;
};

export type LearningState = {
  progress: ConceptProgress[];
  attempts: Attempt[];
  activity: ActivityEvent[];
  /** Latest result per question: answers["<courseId>/<conceptId>"][questionId] = correct. */
  answers: Record<ID, Record<ID, boolean>>;
};

const emptyLearning = (): LearningState => ({ progress: [], attempts: [], activity: [], answers: {} });

/* ------------------------------------------------------------------ paths */

function workspaceDir(workspaceId: string) {
  // Defence in depth: the id comes from a cookie and becomes a path segment.
  if (!WORKSPACE_ID_PATTERN.test(workspaceId)) throw new Error("Invalid workspace id");
  return path.join(DATA_DIR, "workspaces", workspaceId);
}

const COURSE_ID_PATTERN = /^c-[0-9a-f-]{36}$/;

function courseFile(workspaceId: string, courseId: ID, ext: "json" | "pdf") {
  if (!COURSE_ID_PATTERN.test(courseId)) return null;
  return path.join(workspaceDir(workspaceId), "courses", `${courseId}.${ext}`);
}

export function newCourseId(): ID {
  return `c-${crypto.randomUUID()}`;
}

/* ------------------------------------------------------------------ io */

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

/** Write to a temp file then rename, so readers never see half a file. */
async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${crypto.randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(value), "utf8");
  await rename(tmp, file);
}

/** Serialises read-modify-write cycles per file within this server process. */
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(
    key,
    next.catch(() => undefined),
  );
  return next;
}

/* ---------------------------------------------------------------- courses */

export async function saveUploadedPdf(workspaceId: string, courseId: ID, bytes: Uint8Array) {
  const file = courseFile(workspaceId, courseId, "pdf");
  if (!file) throw new Error("Invalid course id");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

export async function readUploadedPdf(workspaceId: string, courseId: ID) {
  const file = courseFile(workspaceId, courseId, "pdf");
  if (!file) throw new Error("Invalid course id");
  return new Uint8Array(await readFile(file));
}

export async function putCourse(workspaceId: string, stored: Omit<StoredCourse, "updatedAt">) {
  const file = courseFile(workspaceId, stored.course.id, "json");
  if (!file) throw new Error("Invalid course id");
  await withLock(file, () => writeJson(file, { ...stored, updatedAt: new Date().toISOString() }));
}

/** Applies `update` to the stored course atomically (per process). */
export async function updateCourse(workspaceId: string, courseId: ID, update: (c: StoredCourse) => StoredCourse) {
  const file = courseFile(workspaceId, courseId, "json");
  if (!file) return;
  await withLock(file, async () => {
    const current = await readJson<StoredCourse>(file);
    if (!current) return;
    await writeJson(file, { ...update(current), updatedAt: new Date().toISOString() });
  });
}

export async function setProcessingStep(workspaceId: string, courseId: ID, step: ProcessingStep) {
  await updateCourse(workspaceId, courseId, (s) => ({
    ...s,
    course: { ...s.course, status: "processing", processing: { jobId: courseId, step } },
  }));
}

export async function failCourse(workspaceId: string, courseId: ID, step: ProcessingStep, code: ProcessingErrorCode) {
  await updateCourse(workspaceId, courseId, (s) => {
    return { ...s, course: { ...s.course, processing: undefined, status: "failed", failure: { step, code } } };
  });
}

/** Marks a job that stopped updating as failed, so the UI never waits forever. */
function withStaleCheck(stored: StoredCourse): StoredCourse {
  const { course } = stored;
  if (course.status !== "processing") return stored;
  if (Date.now() - Date.parse(stored.updatedAt) < STALE_JOB_MS) return stored;
  const { processing, ...rest } = course;
  return {
    ...stored,
    course: { ...rest, status: "failed", failure: { step: processing?.step ?? "extracting", code: "analysis_failed" } },
  };
}

export async function getStoredCourse(workspaceId: string, courseId: ID): Promise<StoredCourse | null> {
  const file = courseFile(workspaceId, courseId, "json");
  if (!file) return null;
  const stored = await readJson<StoredCourse>(file);
  return stored && withStaleCheck(stored);
}

export async function listStoredCourses(workspaceId: string): Promise<StoredCourse[]> {
  const dir = path.join(workspaceDir(workspaceId), "courses");
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const ids = names.filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -".json".length));
  const courses = await Promise.all(ids.map((id) => getStoredCourse(workspaceId, id)));
  return courses.filter((c): c is StoredCourse => c !== null);
}

/* --------------------------------------------------------------- learning */

function learningFile(workspaceId: string) {
  return path.join(workspaceDir(workspaceId), "learning.json");
}

export async function getLearningState(workspaceId: string): Promise<LearningState> {
  return (await readJson<LearningState>(learningFile(workspaceId))) ?? emptyLearning();
}

export async function updateLearningState<T>(
  workspaceId: string,
  update: (state: LearningState) => { state: LearningState; result: T },
): Promise<T> {
  const file = learningFile(workspaceId);
  return withLock(file, async () => {
    const current = (await readJson<LearningState>(file)) ?? emptyLearning();
    const { state, result } = update(current);
    await writeJson(file, state);
    return result;
  });
}

export async function deleteWorkspace(workspaceId: string) {
  await rm(workspaceDir(workspaceId), { recursive: true, force: true });
}
