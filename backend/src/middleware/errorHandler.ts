import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";

// Short, stable error codes. The frontend uses them to show a translated message.
export type ErrorCode =
  | "no_file"
  | "not_pdf"
  | "invalid_pdf"
  | "file_too_large"
  | "no_text_found"
  | "ai_busy"
  | "not_found"
  | "internal";

// An error we throw on purpose, with an HTTP status code (400, 404, 422, 503...),
// a code for the frontend, and a message that is safe to show to the user.
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

// Unknown route -> 404
export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: "Route not found", code: "not_found" });
};

// Every error in the app ends here and is returned as { error: "...", code: "..." }.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Errors we created ourselves: show their message.
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }

  // Upload problems (for example: file too big).
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({ error: "File is too large (max 10 MB)", code: "file_too_large" });
    } else {
      res.status(400).json({ error: err.message, code: "no_file" });
    }
    return;
  }

  // Anything else is a bug or an unexpected problem: log it, hide the details.
  console.error(err);
  res.status(500).json({ error: "Internal server error", code: "internal" });
};
