// Tests the retry rules with FAKE errors and a FAKE clock (no Gemini calls, runs instantly).
// Run: npm run test:retry
import { DEFAULT_RETRY_OPTIONS, withModelFallback, type RetryOptions } from "../src/services/retry";

type Step = number | "ok" | "timeout" | "badjson" | "daily"; // number = HTTP status error; daily = 429 daily quota

function fakeError(step: Step): Error {
  if (step === "timeout") return Object.assign(new Error("The operation was aborted"), { name: "AbortError" });
  if (step === "badjson") return new SyntaxError("Unexpected token");
  if (step === "daily") return Object.assign(new Error("quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier"), { status: 429 });
  return Object.assign(new Error(`HTTP ${step}`), { status: step as number });
}

// Runs a scenario: script[model] = what each call to that model does, in order.
// callMs = how long each fake call takes.
async function scenario(name: string, models: string[], script: Record<string, Step[]>, callMs = 1_000) {
  let clock = 0;
  const waits: number[] = [];
  const calls: string[] = [];
  const options: RetryOptions = {
    ...DEFAULT_RETRY_OPTIONS,
    now: () => clock,
    sleep: async (ms) => {
      waits.push(ms / 1000);
      clock += ms;
    },
    log: () => {},
  };
  let result: string;
  try {
    const r = await withModelFallback(
      models,
      async (model, timeoutMs) => {
        calls.push(model);
        const step = script[model]?.shift() ?? 503;
        clock += step === "timeout" ? timeoutMs : callMs;
        if (step === "ok") return "lessons";
        throw fakeError(step);
      },
      options,
    );
    result = `SUCCESS with ${r.model}`;
  } catch {
    result = "FAILED (all models busy)";
  }
  return { name, result, calls, waits, totalSeconds: clock / 1000 };
}

function check(ok: boolean, label: string) {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  const A = "main-model";
  const B = "fallback-model";
  const C = "last-option";

  // 1) Busy twice, then OK on the main model.
  const s1 = await scenario("busy twice then ok", [A, B, C], { [A]: [503, 429, "ok"] });
  console.log(s1);
  check(s1.result === `SUCCESS with ${A}` && s1.waits.join(",") === "2,4", "retries the same model with 2s, 4s waits");

  // 2) Main model always busy → backoff, then fallback succeeds.
  const s2 = await scenario("main always busy", [A, B, C], { [A]: [503, 503, 503, 503, 503], [B]: ["ok"] });
  console.log(s2);
  check(s2.result === `SUCCESS with ${B}`, "switches to the fallback model");
  check(s2.totalSeconds <= 90, `stays under 90 s (${s2.totalSeconds}s)`);

  // 3) Short budget path: full 2,4,8,16 backoff when there is time (single model, no reserve needed).
  const s3 = await scenario("single model, busy 4 times", [A], { [A]: [503, 503, 503, 503, "ok"] });
  console.log(s3);
  check(s3.waits.join(",") === "2,4,8,16" && s3.result === `SUCCESS with ${A}`, "uses 2s, 4s, 8s, 16s backoff, 4 retries max");

  // 4) Slow model (timeout) → next model immediately, no waiting.
  const s4 = await scenario("main times out", [A, B, C], { [A]: ["timeout"], [B]: [503, "ok"] });
  console.log(s4);
  check(s4.calls[1] === B && s4.result === `SUCCESS with ${B}`, "timeout → next model right away");
  check(s4.totalSeconds <= 90, `stays under 90 s (${s4.totalSeconds}s)`);

  // 5) Everything busy → gives up within the budget.
  const s5 = await scenario("all busy", [A, B, C], {});
  console.log(s5);
  check(s5.result.startsWith("FAILED") && s5.totalSeconds <= 90, `gives up under 90 s (${s5.totalSeconds}s)`);
  check(s5.calls.includes(C), "the last-option model still gets a try");

  // 6) Everything times out → still under the budget.
  const s6 = await scenario("all time out", [A, B, C], { [A]: ["timeout"], [B]: ["timeout"], [C]: ["timeout"] });
  console.log(s6);
  check(s6.totalSeconds <= 90, `all timeouts still under 90 s (${s6.totalSeconds}s)`);

  // 7) Bad JSON → retry same model quickly.
  const s7 = await scenario("bad answer once", [A, B], { [A]: ["badjson", "ok"] });
  console.log(s7);
  check(s7.result === `SUCCESS with ${A}` && s7.waits.join(",") === "2", "bad answer → quick retry of the same model");

  // 8) Our request is wrong (400) → stop immediately.
  const s8 = await scenario("bad request", [A, B], { [A]: [400] });
  console.log(s8);
  check(s8.result.startsWith("FAILED") && s8.calls.length === 1, "400 → stops without useless retries");

  // 9) Daily quota used up (429 "PerDay") → next model at once, no useless waits.
  const s9 = await scenario("daily quota", [A, B], { [A]: ["daily"], [B]: ["ok"] });
  console.log(s9);
  check(s9.result === `SUCCESS with ${B}` && s9.waits.length === 0 && s9.calls.length === 2, "daily quota → next model, no waiting");
}

main();
