import { ApiError } from '../errors';

/**
 * D1 failures the client can retry: the database was overloaded, restarted
 * or unreachable. Everything else is a bug and stays a 500.
 */
const TRANSIENT = [
  /network connection lost/i,
  /overloaded/i,
  /storage operation exceeded timeout/i,
  /internal error/i,
  /reset because its code was updated/i,
];

export function databaseUnavailable(err: unknown): ApiError | null {
  const message = err instanceof Error ? err.message : '';
  if (!message.includes('D1_') || !TRANSIENT.some((p) => p.test(message))) return null;
  return new ApiError(503, 'db_unavailable', 'The service is busy. Please try again.', {
    cause: err,
  });
}
