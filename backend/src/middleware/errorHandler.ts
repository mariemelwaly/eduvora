import type { ErrorRequestHandler, RequestHandler } from "express";

// An error that carries an HTTP status code (400, 404, 422...).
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
  const status = err instanceof HttpError ? err.status : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status >= 500 ? "Internal server error" : err.message,
  });
};
