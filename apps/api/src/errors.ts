import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export interface ApiErrorOptions {
  /** Field-level problems, keyed by field name. Sent to the client. */
  details?: Record<string, string[]>;
  /** The underlying error. Logged for 5xx responses, never sent to the client. */
  cause?: unknown;
}

/** An error with a status and a stable code that the client can act on. */
export class ApiError extends Error {
  readonly details: Record<string, string[]> | undefined;

  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    options: ApiErrorOptions = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.details = options.details;
  }
}

/** The one error shape the API sends: { error: { code, message, requestId, details? } }. */
export function errorResponse(c: Context, err: ApiError): Response {
  if (err.status === 401) c.header('WWW-Authenticate', 'Bearer');
  const requestId: string | undefined = c.get('requestId');
  const error = { code: err.code, message: err.message, requestId, details: err.details };
  return c.json({ error }, err.status);
}
