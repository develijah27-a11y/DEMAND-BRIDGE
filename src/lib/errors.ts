export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string = "INTERNAL_ERROR",
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function toActionError(err: unknown): ActionResult<never> {
  if (err instanceof AppError) {
    return { ok: false, error: err.message, code: err.code };
  }
  if (err instanceof Error) {
    // Never leak internal stack traces or DB internals to clients
    return { ok: false, error: err.message || "An unexpected error occurred.", code: "UNEXPECTED_ERROR" };
  }
  return { ok: false, error: "An unexpected error occurred.", code: "UNKNOWN_ERROR" };
}
