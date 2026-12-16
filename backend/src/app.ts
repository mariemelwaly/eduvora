import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { documentsRouter } from "./routes/documents.routes";

export const app = express();

// Allow the Next.js frontend to call this API from the browser.
const allowedOrigins = env.FRONTEND_URL.split(",").map((url) => url.trim());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// Simple check that the server is alive.
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/documents", documentsRouter);

app.use(notFound);
app.use(errorHandler);
