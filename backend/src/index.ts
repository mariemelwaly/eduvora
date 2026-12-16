import { app } from "./app";
import { env } from "./config/env";

const server = app.listen(env.PORT, () => {
  console.log(`EDUVORA backend running on http://localhost:${env.PORT}`);
});

// Gemini can take a while on big PDFs (plus retries), so allow up to 10 minutes per request.
server.requestTimeout = 10 * 60 * 1000;
