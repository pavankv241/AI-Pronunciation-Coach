/**
 * Resilience helpers for the MCP tool layer: auth check, retry with
 * exponential backoff, and error classification.
 */
import { timingSafeEqual } from "node:crypto";

export class ToolAuthError extends Error {
  constructor(message = "Unauthorized: missing or invalid token") {
    super(message);
    this.name = "ToolAuthError";
  }
}

export class ToolInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolInputError";
  }
}

export class RetriesExhaustedError extends Error {
  constructor(
    public readonly attempts: number,
    public readonly lastError: unknown
  ) {
    super(
      `Upstream call failed after ${attempts} attempt(s): ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`
    );
    this.name = "RetriesExhaustedError";
  }
}

/** Constant-time token comparison. Fails closed if no token is configured. */
export function assertAuthorized(
  provided: string | undefined,
  expected: string | undefined
): void {
  if (!expected || !provided) throw new ToolAuthError();
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new ToolAuthError();
}

/** Transient = worth retrying (rate limit, 5xx, timeouts, network resets). */
export function isTransient(err: unknown): boolean {
  const e = err as { status?: number; code?: string; name?: string };
  if (typeof e?.status === "number") {
    return e.status === 408 || e.status === 429 || e.status >= 500;
  }
  if (e?.name === "AbortError" || e?.name === "APIConnectionError") return true;
  return ["ECONNRESET", "ETIMEDOUT", "ECONNREFUSED", "EAI_AGAIN"].includes(
    e?.code ?? ""
  );
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (attempt: number, delayMs: number, err: unknown) => void;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Run `fn`, retrying transient failures with exponential backoff.
 * Permanent errors (e.g. 400/401) are thrown immediately, unretried.
 */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    baseDelayMs = 250,
    maxDelayMs = 4000,
    sleep = defaultSleep,
    onRetry,
  } = opts;

  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      return await fn(attempt);
    } catch (err) {
      if (!isTransient(err)) throw err;
      if (attempt > maxRetries) throw new RetriesExhaustedError(attempt, err);
      const delay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      onRetry?.(attempt, delay, err);
      await sleep(delay);
    }
  }
}
