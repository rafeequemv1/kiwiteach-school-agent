import { KB_FILE_UPLOAD_PATH, MCP_ENDPOINT_PATH, QUESTION_IMPORT_PATH } from '@kiwiteach/shared';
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
import { forgeRoutes } from './forge/routes';
import { knowledgeBaseRoutes } from './knowledge/routes-bases';
import { knowledgeGenRoutes } from './knowledge/routes-gen';
import { kbPromptRoutes } from './knowledge/routes-prompts';
import { databaseUnavailable } from './lib/d1';
import { errorFields, log } from './log';
import { canonicalHost } from './middleware/canonical-host';
import { requestContext } from './middleware/context';
import { rateLimitByIp, rateLimitByUser } from './middleware/rate-limit';
import { sameOrigin } from './middleware/same-origin';
import { accessTokenRoutes } from './routes/access-tokens';
import { adminRoutes } from './routes/admin';
import { adminBgJobRoutes } from './routes/admin-bg-jobs';
import { adminBillingRoutes } from './routes/admin-billing';
import { adminBusinessRoutes } from './routes/admin-business';
import { adminBusinessOwnerRoutes } from './routes/admin-business-owners';
import { adminEmbeddingRoutes } from './routes/admin-embeddings';
import { adminExtraRoutes } from './routes/admin-extras';
import { adminFigureRoutes } from './routes/admin-figures';
import { adminPeopleRoutes } from './routes/admin-people';
import { adminPlanTierRoutes } from './routes/admin-plan-tiers';
import { adminPlatformRoutes } from './routes/admin-platform';
import { adminQuestionStoreRoutes } from './routes/admin-question-store';
import { adminRoleMemberRoutes } from './routes/admin-role-members';
import { adminRoleRoutes } from './routes/admin-roles';
import { adminUsageApiRoutes } from './routes/admin-usage';
import { aiChatRoutes } from './routes/ai-chat';
import { aiFileRoutes } from './routes/ai-files';
import { aiMcqTestRoutes } from './routes/ai-mcq-tests';
import { aiOutputRoutes } from './routes/ai-outputs';
import { aiSkillRoutes } from './routes/ai-skills';
import { bankMapRoutes } from './routes/bank-map';
import { bankUsageApi } from './routes/bank-usage';
import { billingRoutes, SIGNED_WEBHOOKS } from './routes/billing';
import { billingManageRoutes } from './routes/billing-manage';
import { blueprintRoutes } from './routes/blueprints';
import { businessOwnerRoutes } from './routes/business-owner';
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
import { examSyllabusApiRoutes } from './routes/exam-syllabus';
import { iatTestRoutes } from './routes/iat-tests';
import { inviteRoutes } from './routes/invites';
import { materialRoutes } from './routes/materials';
import { mcpRoutes } from './routes/mcp';
import { mcpConnectApiRoutes } from './routes/mcp-connect';
import { mcpEndpointRoutes } from './routes/mcp-endpoint';
import { mcpOauthRoutes } from './routes/mcp-oauth';
import { meRoutes } from './routes/me';
import { mockTestRoutes } from './routes/mock-tests';
import { onboardingApiRoutes } from './routes/onboarding';
import { onlineExamRoutes } from './routes/online-exams';
import { onlineTestRoutes } from './routes/online-tests';
import { ownQuestionRoutes } from './routes/own-questions';
import { paperPrintRoutes } from './routes/paper-print';
import { paperResultRoutes } from './routes/paper-results';
import { practiceRoutes } from './routes/practice';
import { questionBankRoutes } from './routes/question-bank';
import { questionEditRoutes } from './routes/question-edit';
import { questionFlagApiRoutes } from './routes/question-flags';
import { questionTableRoutes } from './routes/question-table';
import { referenceRoutes } from './routes/references';
import { reportRoutes } from './routes/reports';
import { schoolExtraRoutes } from './routes/school-extras';
import { schoolRoutes } from './routes/schools';
import { settingsRoutes } from './routes/settings';
import { siteDataRoutes } from './routes/site-data';
import { staticRoutes } from './routes/static';
import { studentRoutes } from './routes/students';
import { studyRoutes } from './routes/study';
import { syllabusRoutes } from './routes/syllabus';
import { testAttemptRoutes } from './routes/test-attempts';
import { writtenClassTestRoutes } from './routes/written-tests';

/**
 * Routes anyone may call. Every other /api route needs a session: deny by
 * default. The MCP endpoint checks its own Bearer access token instead
 * (routes/mcp-endpoint.ts), which apps get from /api/oauth (routes/mcp-oauth.ts).
 */
const PUBLIC_ROUTES = [
  '/api/health',
  '/api/auth/*',
  '/api/public/*',
  '/api/oauth/*',
  MCP_ENDPOINT_PATH,
];
const MAX_BODY_BYTES = 64 * 1024;

export const app = new Hono<AppEnv>();
app.use('*', canonicalHost);

/** Uploads that take a larger body and set their own limit (school-extras.ts, materials.ts, knowledge/routes-bases.ts). */
const hasOwnBodyLimit = (c: Context<AppEnv>) =>
  (c.req.method === 'PUT' && /^\/api\/schools\/[^/]+\/logo$/.test(c.req.path)) ||
  (c.req.method === 'POST' && c.req.path === '/api/admin/materials/upload') ||
  (c.req.method === 'POST' && c.req.path === KB_FILE_UPLOAD_PATH) ||
  // Question store imports (a whole paper): routes/admin-question-store.ts (4 MB).
  (c.req.method === 'POST' && c.req.path === QUESTION_IMPORT_PATH) ||
  // AI chat saved outputs (long slide decks): routes/ai-outputs.ts sets its own limit.
  ((c.req.method === 'POST' || c.req.method === 'PATCH') &&
    /^\/api\/schools\/[^/]+\/ai\/outputs(\/[^/]+)?$/.test(c.req.path)) ||
  // Files attached in the AI chat: routes/ai-files.ts sets its own limit (15 MB).
  (c.req.method === 'POST' && /^\/api\/schools\/[^/]+\/ai\/attachments$/.test(c.req.path)) ||
  // Question figures from the operator question table: routes/question-table.ts (3 MB).
  (c.req.method === 'POST' && /^\/api\/admin\/questions\/[^/]+\/figure$/.test(c.req.path));

app.use(
  '/api/*',
  requestContext,
  secureHeaders(),
  except(
    hasOwnBodyLimit,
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
app.route('/', onboardingApiRoutes);
app.route('/', examSyllabusApiRoutes);
app.route('/', schoolRoutes);
app.route('/', settingsRoutes);
app.route('/', adminRoutes);
app.route('/', adminExtraRoutes);
app.route('/', testAttemptRoutes);
app.route('/', studyRoutes);
app.route('/', adminUsageApiRoutes);
app.route('/', adminPlatformRoutes);
app.route('/', adminEmbeddingRoutes);
app.route('/', adminBgJobRoutes);
app.route('/', billingRoutes);
app.route('/', billingManageRoutes);
app.route('/', adminBillingRoutes);
app.route('/', adminPeopleRoutes);
app.route('/', adminRoleRoutes);
app.route('/', adminRoleMemberRoutes);
app.route('/', adminBusinessRoutes);
app.route('/', adminBusinessOwnerRoutes);
app.route('/', adminPlanTierRoutes);
app.route('/', siteDataRoutes);
app.route('/', mockTestRoutes);
app.route('/', schoolExtraRoutes);
app.route('/', inviteRoutes);
app.route('/', aiChatRoutes);
app.route('/', aiSkillRoutes);
app.route('/', aiOutputRoutes);
app.route('/', aiFileRoutes);
app.route('/', forgeRoutes);
app.route('/', mcpRoutes);
app.route('/', mcpEndpointRoutes);
app.route('/', mcpOauthRoutes);
app.route('/', mcpConnectApiRoutes);
app.route('/', accessTokenRoutes);
app.route('/', businessOwnerRoutes);
app.route('/', questionBankRoutes);
app.route('/', bankUsageApi);
app.route('/', ownQuestionRoutes);
app.route('/', questionTableRoutes);
app.route('/', adminFigureRoutes);
app.route('/', bankMapRoutes);
app.route('/', practiceRoutes);
app.route('/', syllabusRoutes);
app.route('/', questionEditRoutes);
app.route('/', questionFlagApiRoutes);
app.route('/', contentToolRoutes);
app.route('/', contentPyqRoutes);
app.route('/', adminQuestionStoreRoutes);
app.route('/', contentSyllabusRoutes);
app.route('/', contentSuggestRoutes);
app.route('/', materialRoutes);
app.route('/', referenceRoutes);
app.route('/', knowledgeBaseRoutes);
app.route('/', kbPromptRoutes);
app.route('/', knowledgeGenRoutes);
app.route('/', classTestRoutes);
app.route('/', paperPrintRoutes);
app.route('/', paperResultRoutes);
app.route('/', classTestQuestionRoutes);
app.route('/', classTestFolderRoutes);
app.route('/', writtenClassTestRoutes);
app.route('/', aiMcqTestRoutes);
app.route('/', blueprintRoutes);
app.route('/', onlineExamRoutes);
app.route('/', onlineTestRoutes);
app.route('/', classRoutes);
app.route('/', studentRoutes);
app.route('/', codeRoutes);
app.route('/', reportRoutes);
app.route('/', contentRoutes);
app.route('/', iatTestRoutes);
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
