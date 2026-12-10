/**
 * Resilient online-exam submit.
 *
 * At a strict common end time every student submits in the same second. Two helpers keep that
 * burst survivable without changing grading:
 * - `autoSubmitStaggerMs`: spread time-up auto-submits over part of the server grace window
 *   (answers are already frozen when the timer hits 0; only the network call waits).
 * - `withSubmitRetry`: retry transient failures (network, 5xx, overload) with backoff until shortly
 *   before the grace window closes. `submit_online_exam_attempt` is idempotent (a second call
 *   returns the stored result), so retrying is safe.
 */

/** Server errors that will not change on retry (raised by the exam RPCs). */
const PERMANENT_ERROR =
  /expired|not found|not authenticated|not assigned|already submitted|has not started|late joining|is empty|could not be loaded|not an online exam|not available/i;

export function isRetryableSubmitError(error: unknown): boolean {
  const message = String((error as { message?: unknown })?.message ?? error ?? '');
  if (!message) return true;
  return !PERMANENT_ERROR.test(message);
}

/** Default server grace when the attempt does not say (matches `graceSeconds` default 30). */
export const DEFAULT_GRACE_SECONDS = 30;

/**
 * Random delay before a time-up auto-submit: up to a third of the grace window, max 10 s.
 * Leaves at least two thirds of the grace window for the request and its retries.
 */
export function autoSubmitStaggerMs(
  graceSeconds: number | null | undefined,
  random: () => number = Math.random,
): number {
  const grace = Number.isFinite(graceSeconds as number)
    ? Math.max(0, graceSeconds as number)
    : DEFAULT_GRACE_SECONDS;
  const maxMs = Math.min(10_000, (grace * 1000) / 3);
  return Math.floor(Math.max(0, Math.min(1, random())) * maxMs);
}

export type SubmitRetryOptions = {
  /** Stop retrying after this client-clock time (ms). Null = only `maxAttempts` applies. */
  deadlineMs?: number | null;
  maxAttempts?: number;
  baseDelayMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  onRetry?: (attempt: number, error: unknown) => void;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function withSubmitRetry<T>(
  fn: () => Promise<T>,
  options: SubmitRetryOptions = {},
): Promise<T> {
  const {
    deadlineMs = null,
    maxAttempts = 6,
    baseDelayMs = 1000,
    now = Date.now,
    sleep = defaultSleep,
    random = Math.random,
    onRetry,
  } = options;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts || !isRetryableSubmitError(error)) break;
      // Exponential backoff with jitter: ~1s, 2s, 4s, 8s ... so retries from many students spread out.
      const delay = Math.round(baseDelayMs * 2 ** (attempt - 1) * (0.5 + random()));
      if (deadlineMs !== null && now() + delay >= deadlineMs) break;
      onRetry?.(attempt, error);
      await sleep(delay);
    }
  }
  throw lastError;
}
