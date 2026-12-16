import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middleware/errorHandler";

export const app = express();

// Allow the Next.js frontend to call this API from the browser.
app.use(cors({ origin: env.FRONTEND_URL }));
app.use(express.json());

// Simple check that the server is alive.
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// (Steps 4-8 will add /api/documents here.)

app.use(notFound);
app.use(errorHandler);
