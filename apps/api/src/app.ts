import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { except } from 'hono/combine';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { authRoutes } from './auth/routes';
import { requireSession } from './auth/session';
import { demoLimits } from './demo/limits';
import type { AppEnv } from './env';
import { ApiError, errorResponse } from './errors';
import { databaseUnavailable } from './lib/d1';
import { errorFields, log } from './log';
import { requestContext } from './middleware/context';
import { rateLimitByIp, rateLimitByUser } from './middleware/rate-limit';
import { sameOrigin } from './middleware/same-origin';
import { adminRoutes } from './routes/admin';
import { adminBillingRoutes } from './routes/admin-billing';
import { adminExtraRoutes } from './routes/admin-extras';
import { aiChatRoutes } from './routes/ai-chat';
import { aiSkillRoutes } from './routes/ai-skills';
import { billingRoutes, SIGNED_WEBHOOKS } from './routes/billing';
import { blogAdminRoutes } from './routes/blog-admin';
import { blogImageRoutes } from './routes/blog-images';
import { blogPublicRoutes } from './routes/blog-public';
import { blueprintRoutes } from './routes/blueprints';
import { classTestFolderRoutes } from './routes/class-test-folders';
import { classTestQuestionRoutes } from './routes/class-test-questions';
import { classTestRoutes } from './routes/class-tests';
import { classRoutes } from './routes/classes';
import { codeRoutes } from './routes/codes';
import { contentRoutes } from './routes/content';
import { contentPyqRoutes } from './routes/content-pyq';
import { contentSuggestRoutes } from './routes/content-suggest';
import { contentSyllabusRoutes } from './routes/content-syllabus';
import { contentToolRoutes } from './routes/content-tools';
import { inviteRoutes } from './routes/invites';
import { meRoutes } from './routes/me';
import { mockTestRoutes } from './routes/mock-tests';
import { onlineExamRoutes } from './routes/online-exams';
import { onlineTestRoutes } from './routes/online-tests';
import { paperPrintRoutes } from './routes/paper-print';
import { paperResultRoutes } from './routes/paper-results';
import { practiceRoutes } from './routes/practice';
import { questionBankRoutes } from './routes/question-bank';
import { questionReportRoutes } from './routes/question-reports';
import { reportRoutes } from './routes/reports';
import { reviewRoutes } from './routes/review';
import { reviewAdminRoutes } from './routes/review-admin';
import { reviewMarkRoutes } from './routes/review-marks';
import { reviewPayoutRoutes } from './routes/review-payouts';
import { schoolExtraRoutes } from './routes/school-extras';
import { schoolRoutes } from './routes/schools';
import { settingsRoutes } from './routes/settings';
import { staticRoutes } from './routes/static';
import { studentRoutes } from './routes/students';
import { syllabusRoutes } from './routes/syllabus';

/** Routes anyone may call. Every other /api route needs a session: deny by default. */
const PUBLIC_ROUTES = ['/api/health', '/api/auth/*', '/api/public/*'];
const MAX_BODY_BYTES = 64 * 1024;

export const app = new Hono<AppEnv>();

/** The logo upload takes a larger body and sets its own limit (routes/school-extras.ts). */
const isLogoUpload = (c: Context<AppEnv>) =>
  c.req.method === 'PUT' && /^\/api\/schools\/[^/]+\/logo$/.test(c.req.path);
/** Blog post writes and images set their own limits (routes/blog-admin.ts, blog-images.ts). */
const isBlogWrite = (c: Context<AppEnv>) =>
  c.req.method !== 'GET' && c.req.path.startsWith('/api/admin/blog');

app.use(
  '/api/*',
  requestContext,
  secureHeaders(),
  except(
    (c: Context<AppEnv>) => isLogoUpload(c) || isBlogWrite(c),
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        errorResponse(c, new ApiError(413, 'payload_too_large', 'Request too large.')),
    }),
  ),
  sameOrigin,
);
app.use('/api/*', except(PUBLIC_ROUTES, requireSession, rateLimitByUser, demoLimits));
// Signed webhooks come from a few provider addresses; their signature is the check.
app.use('/api/public/*', except(SIGNED_WEBHOOKS, rateLimitByIp('PUBLIC_LIMITER')));

app.get('/api/health', (c) => c.json({ status: 'ok' }));
app.route('/', authRoutes);
app.route('/', meRoutes);
app.route('/', schoolRoutes);
app.route('/', settingsRoutes);
app.route('/', adminRoutes);
app.route('/', adminExtraRoutes);
app.route('/', billingRoutes);
app.route('/', adminBillingRoutes);
app.route('/', mockTestRoutes);
app.route('/', schoolExtraRoutes);
app.route('/', inviteRoutes);
app.route('/', aiChatRoutes);
app.route('/', aiSkillRoutes);
app.route('/', questionBankRoutes);
app.route('/', practiceRoutes);
app.route('/', syllabusRoutes);
app.route('/', reviewRoutes);
app.route('/', reviewMarkRoutes);
app.route('/', reviewAdminRoutes);
app.route('/', reviewPayoutRoutes);
app.route('/', questionReportRoutes);
app.route('/', contentToolRoutes);
app.route('/', contentPyqRoutes);
app.route('/', contentSyllabusRoutes);
app.route('/', contentSuggestRoutes);
app.route('/', classTestRoutes);
app.route('/', paperPrintRoutes);
app.route('/', paperResultRoutes);
app.route('/', classTestQuestionRoutes);
app.route('/', classTestFolderRoutes);
app.route('/', blueprintRoutes);
app.route('/', onlineExamRoutes);
app.route('/', onlineTestRoutes);
app.route('/', classRoutes);
app.route('/', studentRoutes);
app.route('/', codeRoutes);
app.route('/', reportRoutes);
app.route('/', contentRoutes);
app.route('/', blogImageRoutes);
app.route('/', blogAdminRoutes);
app.route('/', blogPublicRoutes);
app.route('/', staticRoutes);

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
