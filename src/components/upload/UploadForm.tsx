"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { routes } from "@/config/brand";
import { analysisAvailable, uploadRules } from "@/config/upload";
import { useRouter } from "@/i18n/navigation";
import { titleFromFileName, validateCourseFile, type FileProblem } from "@/features/upload/rules";
import { routing } from "@/i18n/routing";
import { buttonClasses } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { InfoIcon, Notice } from "@/components/ui/Notice";
import { SpaceIcon } from "@/components/space/SpaceIcon";
import { cn } from "@/lib/cn";

/**
 * Upload form. The browser validates for instant feedback; POST /api/courses validates again,
 * stores the PDF and starts the analysis, then we go to the course page, which follows the steps.
 */
type ServerProblem = FileProblem | "server" | "no_session";
export function UploadForm() {
  const t = useTranslations("upload");
  const languages = useTranslations("space.languages");
  const locale = useLocale();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<string>(locale);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverProblem, setServerProblem] = useState<ServerProblem | null>(null);
  const router = useRouter();
  const refocus = useRef(false);
  const errorId = useId();
  const unavailableId = useId();

  const choose = (f: File | undefined) => {
    if (!f) return;
    const issue = validateCourseFile(f);
    setProblem(issue);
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
    if (input.current) input.current.value = "";
    refocus.current = true; // the input is hidden until the dropzone re-renders
  };

  useEffect(() => {
    if (!file && refocus.current) {
      refocus.current = false;
      input.current?.focus();
    }
  }, [file]);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files[0]);
  };

  const sizeMB = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

  const submit = async () => {
    if (!analysisAvailable || !file || !title.trim() || submitting) return;
    setSubmitting(true);
    setServerProblem(null);
    const body = new FormData();
    body.set("file", file);
    body.set("title", title.trim());
    body.set("language", language);
    try {
      const res = await fetch("/api/courses", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { courseId?: string; error?: string };
      if (res.ok && data.courseId) {
        router.push(routes.space.course(data.courseId));
        return; // keep the button busy while the next page loads
      }
      const known: ServerProblem[] = ["not_pdf", "too_large", "empty", "no_session"];
      setServerProblem(known.includes(data.error as ServerProblem) ? (data.error as ServerProblem) : "server");
    } catch {
      setServerProblem("server");
    }
    setSubmitting(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="grid gap-6"
      noValidate
    >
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
            <button type="button" onClick={clear} className={buttonClasses({ variant: "ghost" })}>
              {t("file.remove")}
            </button>
          </div>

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
          <Field label={t("fields.language")} hint={t("fields.languageHint")}>
            {(ids) => (
              <Select id={ids.id} aria-describedby={ids.describedBy} value={language} onChange={(e) => setLanguage(e.target.value)}>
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

      {serverProblem && (
        <Notice tone="error" role="alert" icon={<InfoIcon />}>
          {t(`errors.${serverProblem}`, { size: String(uploadRules.maxFileSizeMB) })}
        </Notice>
      )}

      {analysisAvailable && file && <p className="text-sm text-ink-muted">{t("privacy")}</p>}

      <button
        type="submit"
        disabled={!analysisAvailable || !file || !title.trim() || submitting}
        aria-describedby={!analysisAvailable ? unavailableId : undefined}
        aria-busy={submitting || undefined}
        className={buttonClasses({ size: "lg", className: "w-full sm:w-fit" })}
      >
        {submitting ? t("uploading") : t("analyze")}
      </button>
    </form>
  );
}
