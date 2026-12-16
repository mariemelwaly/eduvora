import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";

// An error we throw on purpose, with an HTTP status code (400, 404, 422, 503...)
// and a message that is safe to show to the user.
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Unknown route -> 404
export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: "Route not found" });
};

// Every error in the app ends here and is returned as { error: "..." }.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Errors we created ourselves: show their message.
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  // Upload problems (for example: file too big).
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 10 MB)" : err.message;
    res.status(400).json({ error: message });
    return;
  }

  // Anything else is a bug or an unexpected problem: log it, hide the details.
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
