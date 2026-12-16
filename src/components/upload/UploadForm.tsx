"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { apiBaseUrl, apiErrorCodes, type ApiErrorCode } from "@/config/api";
import { routes } from "@/config/brand";
import { analysisAvailable, uploadRules } from "@/config/upload";
import { titleFromFileName, validateCourseFile, type FileProblem } from "@/features/upload/rules";
import { useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { buttonClasses } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { InfoIcon, Notice } from "@/components/ui/Notice";
import { SpaceIcon } from "@/components/space/SpaceIcon";
import { cn } from "@/lib/cn";

/**
 * After this long we tell the learner the AI is busy and EDUVORA is retrying.
 * A normal answer takes ~10–30 s; the backend gives up after ~90 s in total (backend/src/services/retry.ts).
 */
const SLOW_AFTER_SECONDS = 20;

type UploadError = ApiErrorCode | "network" | "unknown";
type Phase =
  | { kind: "idle" }
  | { kind: "analyzing"; startedAt: number }
  | { kind: "done" }
  | { kind: "error"; error: UploadError }
  | { kind: "cancelled" };

/**
 * Upload form.
 * Choosing and validating a PDF happens in the browser first (instant feedback).
 * With the backend configured (`analysisAvailable`, see src/config/api.ts), "Analyze" sends the PDF
 * to `POST {NEXT_PUBLIC_API_URL}/api/documents`. The backend re-validates it, generates the lessons
 * with Gemini (10–30 s, up to ~90 s when the AI is busy) and returns the course; we then open its world.
 * Without the backend, Analyze stays disabled and the file never leaves the device.
 */
export function UploadForm() {
  const t = useTranslations("upload");
  const languages = useTranslations("space.languages");
  const locale = useLocale();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<string>(locale);
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);
  const refocus = useRef(false);
  const errorId = useId();
  const unavailableId = useId();
  const busy = phase.kind === "analyzing" || phase.kind === "done";

  const choose = (f: File | undefined) => {
    if (!f) return;
    const issue = validateCourseFile(f);
    setProblem(issue);
    setPhase({ kind: "idle" });
    if (issue) {
      setFile(null);
      return;
    }
    setFile(f);
    setTitle(titleFromFileName(f.name));
  };

  const clear = () => {
    setFile(null);
    setProblem(null);
    setTitle("");
    setPhase({ kind: "idle" });
    if (input.current) input.current.value = "";
    refocus.current = true; // the input is hidden until the dropzone re-renders
  };

  useEffect(() => {
    if (!file && refocus.current) {
      refocus.current = false;
      input.current?.focus();
    }
  }, [file]);

  // Leaving the page cancels a running analysis request.
  useEffect(() => () => abort.current?.abort(), []);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!busy) choose(e.dataTransfer.files[0]);
  };

  const analyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!analysisAvailable || !apiBaseUrl || !file || busy) return;

    const controller = new AbortController();
    abort.current = controller;
    setPhase({ kind: "analyzing", startedAt: Date.now() });

    const body = new FormData();
    body.append("file", file);
    body.append("language", language);

    try {
      const res = await fetch(`${apiBaseUrl}/api/documents`, { method: "POST", body, signal: controller.signal });
      const data: unknown = await res.json().catch(() => null);

      if (!res.ok) {
        setPhase({ kind: "error", error: errorFromResponse(res.status, data) });
        return;
      }
      const documentId = (data as { documentId?: unknown } | null)?.documentId;
      if (typeof documentId !== "string") {
        setPhase({ kind: "error", error: "unknown" });
        return;
      }
      setPhase({ kind: "done" });
      router.push(routes.space.world(documentId));
    } catch (err) {
      if (controller.signal.aborted) setPhase({ kind: "cancelled" });
      else setPhase({ kind: "error", error: err instanceof TypeError ? "network" : "unknown" });
    } finally {
      abort.current = null;
    }
  };

  const sizeMB = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

  return (
    <form onSubmit={analyze} className="grid gap-6" noValidate aria-busy={busy}>
      {/* The input itself is the keyboard path (focusable, labelled); the zone adds drag & drop. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative grid justify-items-center gap-3 rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors duration-200",
          "focus-within:border-forest",
          dragging ? "border-forest bg-butter-wash" : problem ? "border-coral bg-coral-wash/40" : "border-forest/20 bg-paper",
          file && "hidden",
        )}
      >
        <span className="grid size-14 place-items-center rounded-full bg-butter">
          <SpaceIcon name="upload" className="size-7" />
        </span>
        <p className="font-display text-xl font-bold">{dragging ? t("dropzone.dragging") : t("dropzone.title")}</p>
        <p className="text-sm text-ink-muted">{t("dropzone.or")}</p>
        <label className={buttonClasses({ variant: "primary", className: "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest" })}>
          {t("dropzone.browse")}
          <input
            ref={input}
            type="file"
            accept={[...uploadRules.acceptedMimeTypes, ...uploadRules.acceptedExtensions].join(",")}
            aria-label={t("dropzone.label")}
            aria-describedby={problem ? errorId : undefined}
            aria-invalid={problem ? true : undefined}
            onChange={(e) => choose(e.target.files?.[0])}
            className="sr-only"
          />
        </label>
        <p className="text-xs text-ink-muted">{t("dropzone.rules", { size: String(uploadRules.maxFileSizeMB) })}</p>
      </div>

      <p id={errorId} role="alert" className={cn("text-sm font-medium text-coral-deep", !problem && "sr-only")}>
        {problem && t(`errors.${problem}`, { size: String(uploadRules.maxFileSizeMB) })}
      </p>

      {file && (
        <>
          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-paper p-5">
            <span aria-hidden className="grid h-14 w-11 shrink-0 place-items-center rounded-sm bg-coral-wash text-[0.65rem] font-bold text-coral-deep">
              PDF
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <p className="truncate font-semibold">
                <bdi>{file.name}</bdi>
              </p>
              <p className="text-sm text-ink-muted">
                {t("file.size", { size: sizeMB(file.size) })} ·{" "}
                <span className="font-medium text-forest">{t("file.ready")}</span>
              </p>
            </div>
            <button type="button" onClick={clear} disabled={busy} className={buttonClasses({ variant: "ghost" })}>
              {t("file.remove")}
            </button>
          </div>

          {/* The backend names courses after their file, so the title field only shows in demo mode. */}
          {!analysisAvailable && (
            <Field label={t("fields.title")} hint={t("fields.titleHint")}>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  aria-describedby={ids.describedBy}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                />
              )}
            </Field>
          )}
          <Field label={t("fields.language")} hint={t("fields.languageHint")}>
            {(ids) => (
              <Select
                id={ids.id}
                aria-describedby={ids.describedBy}
                value={language}
                disabled={busy}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {routing.locales.map((l) => (
                  <option key={l} value={l}>
                    {languages(l)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </>
      )}

      {!analysisAvailable && (
        <Notice tone="info" icon={<InfoIcon />} title={t("unavailable.title")}>
          <span id={unavailableId}>{t("unavailable.body")}</span>
        </Notice>
      )}

      {/* Live region: announces progress, success and errors to screen readers too. */}
      <div aria-live="polite">
        {phase.kind === "analyzing" && (
          <AnalyzingPanel startedAt={phase.startedAt} onCancel={() => abort.current?.abort()} />
        )}
        {phase.kind === "done" && (
          <Notice tone="info" icon={<InfoIcon />}>
            {t("success")}
          </Notice>
        )}
        {phase.kind === "cancelled" && (
          <Notice tone="warning" icon={<InfoIcon />}>
            {t("cancelled")}
          </Notice>
        )}
        {phase.kind === "error" && (
          <Notice tone="error" role="alert" icon={<InfoIcon />} title={t("errorTitle")}>
            {t(`apiErrors.${phase.error}`, { size: String(uploadRules.maxFileSizeMB) })}
          </Notice>
        )}
      </div>

      {!busy && (
        <button
          type="submit"
          disabled={!analysisAvailable || !file || (!analysisAvailable && !title.trim())}
          aria-describedby={!analysisAvailable ? unavailableId : undefined}
          className={buttonClasses({ size: "lg", className: "w-full sm:w-fit" })}
        >
          {phase.kind === "error" ? t("retry") : t("analyze")}
        </button>
      )}
    </form>
  );
}

/** Honest progress: a spinner and the real elapsed time — no invented percentages. */
function AnalyzingPanel({ startedAt, onCancel }: { startedAt: number; onCancel: () => void }) {
  const t = useTranslations("upload.loading");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  return (
    <div role="status" className="grid gap-4 rounded-lg border border-butter bg-butter-wash p-6">
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="size-9 shrink-0 animate-spin rounded-full border-4 border-forest/15 border-t-forest motion-reduce:animate-none"
        />
        <p className="font-display text-lg font-bold">{t("title")}</p>
      </div>
      <p className="text-sm">{t("body")}</p>
      {/* The ticking counter is visual only: screen readers would otherwise hear it every second. */}
      <p aria-hidden className="text-sm font-semibold text-forest tabular-nums">
        {t("elapsed", { seconds: String(seconds) })}
      </p>
      {seconds >= SLOW_AFTER_SECONDS && <p className="text-sm">{t("slow")}</p>}
      <button type="button" onClick={onCancel} className={buttonClasses({ variant: "outline", className: "w-fit bg-paper" })}>
        {t("cancel")}
      </button>
    </div>
  );
}

/** Backend errors look like { error, code }. Use the code; fall back to the HTTP status. */
function errorFromResponse(status: number, data: unknown): UploadError {
  const code = (data as { code?: unknown } | null)?.code;
  if (typeof code === "string" && (apiErrorCodes as readonly string[]).includes(code)) return code as ApiErrorCode;
  if (status === 413) return "file_too_large";
  if (status === 422) return "no_text_found";
  if (status === 503) return "ai_busy";
  if (status >= 500) return "internal";
  return "unknown";
}
