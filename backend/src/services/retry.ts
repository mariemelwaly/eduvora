// Retry rules for calling an AI model that is often "busy" (free tier).
//
// For each model in order (main → fallback → last option):
//   - 503 / 429 / 500 / 502 (busy or rate-limited) → wait, then retry the SAME model,
//     up to 4 retries with exponential backoff: 2s, 4s, 8s, 16s.
//   - timeout / 504 / network error (model too slow) or 404 (model not available)
//     → switch to the NEXT model right away.
//   - bad answer (invalid JSON) → retry the same model (counts as a retry, short wait).
//   - other 4xx (our request is wrong) → stop: another try would fail the same way.
// Everything stays inside one total time budget (~90 s), so the student never waits forever.
// If the budget is nearly used up, we skip a long wait and switch model instead,
// keeping some time for the models that are still left.

export interface RetryOptions {
  /** Total time for everything, in ms. */
  budgetMs: number;
  /** Max time for one call, in ms. */
  attemptTimeoutMs: number;
  /** Waits between retries of the same model, in ms. Its length = max retries per model. */
  backoffMs: number[];
  /** Time kept for each model still waiting its turn, in ms. */
  reservePerModelMs: number;
  /** Don't start a call with less time than this left, in ms. */
  minAttemptMs: number;
  /** For tests: replaceable clock and sleep. */
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
}

export const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  budgetMs: 90_000,
  attemptTimeoutMs: 45_000,
  backoffMs: [2_000, 4_000, 8_000, 16_000],
  reservePerModelMs: 20_000,
  minAttemptMs: 8_000,
};

export type ErrorKind = "busy" | "slow" | "unavailable" | "bad_answer" | "fatal";

/** Sort an error into what we should do next (see the rules at the top of this file). */
export function classifyError(err: unknown): ErrorKind {
  const status = (err as { status?: number })?.status;
  if (typeof status === "number") {
    // A daily quota ("...PerDay...") only resets tomorrow: waiting a few seconds can't help.
    if (status === 429 && /PerDay|per day/i.test(String((err as { message?: string })?.message))) return "unavailable";
    if ([429, 500, 502, 503].includes(status)) return "busy";
    if (status === 504 || status === 408) return "slow";
    if (status === 404) return "unavailable";
    return "fatal";
  }
  const name = (err as { name?: string })?.name;
  if (name === "ZodError" || err instanceof SyntaxError) return "bad_answer";
  // Timeouts (AbortError) and network problems have no HTTP status.
  return "slow";
}

export class AllModelsFailedError extends Error {
  constructor(public lastError: unknown) {
    super("All AI models failed or were busy");
  }
}

export interface RetryResult<T> {
  value: T;
  model: string;
  attempts: number;
  elapsedMs: number;
}

/** Remove empty and repeated model names, keeping the order. */
export function modelChain(...models: Array<string | undefined>): string[] {
  return [...new Set(models.map((m) => m?.trim()).filter((m): m is string => Boolean(m)))];
}

/**
 * Call `call(model, timeoutMs)` with retries, backoff and model fallback.
 * Resolves with the first success, or throws AllModelsFailedError.
 */
export async function withModelFallback<T>(
  models: string[],
  call: (model: string, timeoutMs: number) => Promise<T>,
  options: RetryOptions = DEFAULT_RETRY_OPTIONS,
): Promise<RetryResult<T>> {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const log = options.log ?? ((m: string) => console.warn(m));
  const started = now();
  const deadline = started + options.budgetMs;
  let attempts = 0;
  let lastError: unknown = new Error("No model was tried");

  for (let m = 0; m < models.length; m++) {
    const model = models[m];
    const modelsLeftAfter = models.length - m - 1;
    // Time we must leave for the models after this one.
    const reserved = modelsLeftAfter * options.reservePerModelMs;

    for (let retry = 0; retry <= options.backoffMs.length; retry++) {
      const timeLeft = deadline - now() - reserved;
      if (timeLeft < options.minAttemptMs) {
        log(`  ${model}: not enough time left, moving on`);
        break;
      }

      attempts++;
      const timeout = Math.min(options.attemptTimeoutMs, timeLeft);
      try {
        const value = await call(model, timeout);
        return { value, model, attempts, elapsedMs: now() - started };
      } catch (err) {
        lastError = err;
        const kind = classifyError(err);
        const message = err instanceof Error ? err.message.slice(0, 120) : String(err);
        log(`  ${model} try ${retry + 1} failed (${kind}): ${message}`);

        if (kind === "fatal") throw new AllModelsFailedError(err);
        if (kind === "slow" || kind === "unavailable") break; // next model

        // busy or bad answer → wait, then retry the same model (if retries and time remain)
        if (retry === options.backoffMs.length) break;
        const wait = kind === "bad_answer" ? Math.min(options.backoffMs[0], 2_000) : options.backoffMs[retry];
        if (deadline - now() - reserved - wait < options.minAttemptMs) {
          log(`  ${model}: no time for a ${wait / 1000}s wait, switching model`);
          break;
        }
        await sleep(wait);
      }
    }
  }

  throw new AllModelsFailedError(lastError);
}
