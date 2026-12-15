import { describe, it, expect, vi, afterEach } from "vitest";
import { runSafeSubmission } from "./submission";

describe("runSafeSubmission", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns success when action resolves ok", async () => {
    const out = await runSafeSubmission(async () => ({ ok: true, data: { id: "123" } }));
    expect(out.status).toBe("success");
    expect(out.result?.ok).toBe(true);
  });

  it("returns failed and preserves error message when action returns error", async () => {
    const out = await runSafeSubmission(async () => ({
      ok: false,
      error: "Insufficient wallet balance",
      code: "INSUFFICIENT_FUNDS",
    }));
    expect(out.status).toBe("failed");
    expect(out.error).toBe("Insufficient wallet balance");
  });

  it("returns outcome_unknown on timeout without retrying", async () => {
    const fn = vi.fn(
      () =>
        new Promise<{ ok: true; data: undefined }>((resolve) => {
          setTimeout(() => resolve({ ok: true, data: undefined }), 500);
        })
    );
    const out = await runSafeSubmission(fn, 20);
    expect(out.status).toBe("outcome_unknown");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("returns offline immediately when navigator.onLine is false", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const fn = vi.fn(async () => ({ ok: true as const, data: undefined }));
    const out = await runSafeSubmission(fn);
    expect(out.status).toBe("offline");
    expect(fn).not.toHaveBeenCalled();
  });
});
