import type { ActionResult } from "@/lib/errors";

export type SubmissionStatus =
  | "idle"
  | "submitting"
  | "success"
  | "failed"
  | "outcome_unknown"
  | "offline";

export interface SafeSubmissionOutcome<T> {
  status: SubmissionStatus;
  result?: ActionResult<T>;
  error?: string;
}

/**
 * Wraps an async server-action mutation with offline detection, strict timeout
 * handling (returning `outcome_unknown` instead of silently retrying financial or
 * non-idempotent requests), and uniform failure state preservation.
 */
export async function runSafeSubmission<T>(
  fn: () => Promise<ActionResult<T>>,
  timeoutMs = 20000
): Promise<SafeSubmissionOutcome<T>> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      status: "offline",
      error: "You appear to be offline. Your form data was kept—reconnect and try again.",
    };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("__TIMEOUT__"));
        }, timeoutMs);
      }),
    ]);

    if (!res.ok) {
      return { status: "failed", result: res, error: res.error };
    }
    return { status: "success", result: res };
  } catch (err) {
    if (err instanceof Error && err.message === "__TIMEOUT__") {
      return {
        status: "outcome_unknown",
        error:
          "The server is taking longer than expected. Refresh this page to check if your action already completed before retrying.",
      };
    }
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Something went wrong. Please try again.",
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
