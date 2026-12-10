import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { except } from 'hono/combine';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import type { AppEnv } from './env';
import { ApiError, errorResponse } from './errors';
import { databaseUnavailable } from './lib/pg';
import { errorFields, log } from './log';
import { requireAuth } from './middleware/auth';
import { requestContext } from './middleware/context';
import { database } from './middleware/db';
import { rateLimitByUser } from './middleware/rate-limit';
import { meRoutes } from './routes/me';
import { schoolRoutes } from './routes/schools';

/** Routes anyone may call. Every other /api route needs a signed-in user: deny by default. */
const PUBLIC_ROUTES = ['/api/health'];
const MAX_BODY_BYTES = 64 * 1024;

export const app = new Hono<AppEnv>();

app.use(
  '/api/*',
  requestContext,
  secureHeaders(),
  bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => errorResponse(c, new ApiError(413, 'payload_too_large', 'Request too large.')),
  }),
);
app.use('/api/*', except(PUBLIC_ROUTES, requireAuth, rateLimitByUser), database);

app.get('/api/health', (c) => c.json({ status: 'ok' }));
app.route('/', meRoutes);
app.route('/', schoolRoutes);

app.notFound((c) => errorResponse(c, new ApiError(404, 'not_found', 'Not found.')));

app.onError((err, c) => {
  const apiError = toApiError(err);
  if (apiError.status >= 500) {
    log('error', apiError.code, {
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      ...errorFields(apiError.cause ?? err),
    });
  }
  return errorResponse(c, apiError);
});

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  // Hono raises these for client mistakes such as a malformed JSON body.
  if (err instanceof HTTPException && err.status < 500) {
    return new ApiError(err.status, 'bad_request', err.message || 'Bad request.', { cause: err });
  }
  return (
    databaseUnavailable(err) ??
    new ApiError(500, 'internal', 'Something went wrong. Please try again.', { cause: err })
  );
}
