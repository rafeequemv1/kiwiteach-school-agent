import * as z from 'zod';
import { accessTokenRoutes } from './access-tokens';
import { adminLabRoutes } from './admin-labs';
import { aiChatRoutes } from './ai-chat';
import { aiFileRoutes } from './ai-files';
import { aiForgeRoutes } from './ai-forge';
import { mcpRoutes } from './ai-mcp';
import { aiOutputRoutes } from './ai-outputs';
import { aiSkillRoutes } from './ai-skills';
import { bgJobRoutes } from './bg-jobs';
import { billingRoutes } from './billing';
import { billingManageRoutes } from './billing-manage';
import { blogRoutes } from './blog';
import { blogAiRoutes } from './blog-ai';
import { businessOwnerRoutes } from './business-owner';
import { classTestWorkflowRoutes } from './class-test-workflow';
import { classTestRoutes } from './class-tests';
import { contentAdminRoutes } from './content-admin';
import { contentToolRoutes } from './content-tools';
import { demoRoutes } from './demo';
import { embeddingRoutes } from './embeddings';
import { knowledgeRoutes } from './knowledge';
import { knowledgeGenRoutes } from './knowledge-gen';
import { kbPromptRoutes } from './knowledge-prompts';
import { materialRoutes } from './materials';
import { mockTestRoutes } from './mock-tests';
import { onlineExamManageRoutes } from './online-exam-manage';
import { onlineExamRoutes } from './online-exams';
import { ownQuestionRoutes } from './own-questions';
import { paperPrintRoutes } from './paper-print';
import { paperResultRoutes } from './paper-results';
import { peopleRoutes } from './people';
import { planTierRoutes } from './plan-tiers';
import { platformSettingsRoutes } from './platform-settings';
import { practiceRoutes } from './practice';
import { qualityRoutes } from './quality';
import { BankChaptersResponse, BankQuestionsQuery, BankQuestionsResponse } from './question-bank';
import { questionEnrichRoutes } from './question-enrich';
import { questionTableRoutes } from './question-table';
import { referenceRoutes } from './references';
import { reportExtraRoutes } from './report-extras';
import {
  EditReviewBody,
  MyReviewsQuery,
  MyReviewsResponse,
  PlatformRoleSchema,
  ReviewChaptersResponse,
  ReviewMarkResponse,
  ReviewQueueQuery,
  ReviewQueueResponse,
  SubmitReviewBody,
} from './review';
import {
  AdminEditQuestionBody,
  AdminQuestionResponse,
  AdminReviewersResponse,
  AdminReviewsQuery,
  AdminReviewsResponse,
  PayoutResponse,
  PayoutsResponse,
  RecordPayoutBody,
  ResolveReviewBody,
  ResolveReviewResponse,
} from './review-admin';
import { PERMISSION_KEYS, type Permission, ROLES } from './roles';
import { settingsRoutes } from './settings';
import { settingsExtraRoutes } from './settings-extras';
import { signupAttributionRoutes } from './signup-attribution';
import { studentRoutes } from './students';
import { syllabusRoutes } from './syllabus';

/**
 * The API contract. Each route is declared once here; the Worker validates
 * input with these schemas and the browser validates responses with them,
 * so the two sides cannot drift apart.
 */

export const Uuid = z.uuid();
export const RoleSchema = z.enum(ROLES);
export const MemberStatusSchema = z.enum(['active', 'invited', 'suspended']);

/** 3 to 48 characters: lowercase letters, digits and inner hyphens. Mirrors the DB check. */
export const SchoolSlug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/, {
    message:
      'Use 3 to 48 lowercase letters, digits or hyphens, starting and ending with a letter or digit',
  });

export const CreateSchoolBody = z.object({
  name: z.string().trim().min(2).max(120),
  slug: SchoolSlug,
});

export const SchoolSummary = z.object({
  id: Uuid,
  name: z.string(),
  slug: z.string(),
  role: RoleSchema,
  /** #rrggbb, set in Settings. */
  brandColor: z.string().nullable().default(null),
  /** Changes when the logo changes (for caching); null without a logo. */
  logoVersion: z.string().nullable().default(null),
  /**
   * What this person may do here: their role's permissions plus any custom
   * role grants (effectivePermissions). Filled by GET /api/me.
   */
  permissions: z.array(z.enum(PERMISSION_KEYS as [Permission, ...Permission[]])).default([]),
});

/** Student or teacher: the old sign-up asked, and the app asks once if not. */
export const AccountType = z.enum(['student', 'teacher']);
export type AccountType = z.infer<typeof AccountType>;

export const MeUser = z.object({
  id: Uuid,
  email: z.string(),
  displayName: z.string().nullable(),
  accountType: AccountType.nullable(),
  /** Set for a demo account: when it and its sample school are deleted. */
  demoExpiresAt: z.number().int().nullable().optional(),
});

export const AccountTypeBody = z.strictObject({ accountType: AccountType });

export const MeResponse = z.object({
  user: MeUser,
  schools: z.array(SchoolSummary),
  /** KiwiTeach staff roles, outside any school (question reviewers, operators). */
  platformRoles: z.array(PlatformRoleSchema),
});

export const SchoolResponse = z.object({ school: SchoolSummary });

export const SchoolParams = z.object({ schoolId: Uuid });

/** Keyset pagination: pass the previous page's `nextCursor` to get the next page. */
export const MembersQuery = z.object({
  role: RoleSchema.optional(),
  limit: z.coerce.number<number>().int().min(1).max(200).default(50),
  cursor: z.string().max(1024).optional(),
});

export const Member = z.object({
  userId: Uuid,
  displayName: z.string().nullable(),
  role: RoleSchema,
  status: MemberStatusSchema,
});

export const MembersResponse = z.object({
  members: z.array(Member),
  nextCursor: z.string().nullable(),
});

// Sign-in ----------------------------------------------------------------------

export const SIGN_IN_CODE_LENGTH = 6;

/** Lowercased and trimmed, so one person has one account however they type it. */
export const EmailAddress = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const EmailStartBody = z.object({ email: EmailAddress });
export const EmailStartResponse = z.object({ sent: z.literal(true) });

export const EmailVerifyBody = z.object({
  email: EmailAddress,
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${SIGN_IN_CODE_LENGTH}}$`), { message: 'Enter the 6-digit code' }),
});
/** Who just signed in; `GET /api/me` has the rest. */
export const SignedInResponse = z.object({ user: MeUser.pick({ id: true, email: true }) });
export const OkResponse = z.object({ ok: z.literal(true) });
export const SignInMethodsResponse = z.object({
  google: z.boolean(),
  /** Google's public OAuth client id, for One Tap; null when Google is off. */
  googleClientId: z.string().nullable(),
});
/** Google One Tap: a nonce the ID token must carry (also set in a short-lived cookie). */
export const GoogleOneTapNonceResponse = z.object({ nonce: z.string() });
export const GoogleOneTapBody = z.object({
  /** The ID token Google's One Tap gives the page. */
  credential: z.string().min(1).max(4096),
  /** Where to go after sign-in; checked with `safeReturnPath`. */
  return: z.string().max(512).optional(),
});
export const GoogleOneTapResponse = z.object({ redirect: z.string() });

/** Browser navigations, not API calls: they redirect. */
/** The signed-in app; the public website owns every other path. */
export const APP_PATH = '/app';
/** The sign-in page, on the public site (`?return=<path>` to come back). */
export const SIGN_IN_PATH = '/login';

/**
 * Where to send someone after sign-in: a path on this site, or the app.
 * Never another site, so a link cannot use our sign-in to redirect elsewhere.
 */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || value.length > 512 || !value.startsWith('/') || value.startsWith('//')) {
    return APP_PATH;
  }
  // Browsers drop tabs and newlines inside URLs ("/\t/evil.com" becomes "//evil.com")
  // and read a backslash as a slash, so refuse whitespace, control characters and "\\".
  // biome-ignore lint/suspicious/noControlCharactersInRegex: matching them is the point
  if (/[\u0000-\u0020\u007f-\u00a0\u2028\u2029\\]/.test(value)) return APP_PATH;
  try {
    const base = 'https://x.invalid';
    const url = new URL(value, base);
    if (url.origin !== base) return APP_PATH;
  } catch {
    return APP_PATH;
  }
  return value;
}
export const GOOGLE_SIGN_IN_PATH = '/api/auth/google/start';
export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';

export const ErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    /** Field-level problems for `invalid_input`, keyed by field name. */
    details: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export interface RouteSpec {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: `/api/${string}`;
  query?: z.ZodType;
  body?: z.ZodType;
  response: z.ZodType;
}

export const routes = {
  emailStart: {
    method: 'POST',
    path: '/api/auth/email/start',
    body: EmailStartBody,
    response: EmailStartResponse,
  },
  emailVerify: {
    method: 'POST',
    path: '/api/auth/email/verify',
    body: EmailVerifyBody,
    response: SignedInResponse,
  },
  signOut: { method: 'POST', path: '/api/auth/sign-out', response: OkResponse },
  signInMethods: { method: 'GET', path: '/api/auth/methods', response: SignInMethodsResponse },
  googleOneTapNonce: {
    method: 'GET',
    path: '/api/auth/google/one-tap/nonce',
    response: GoogleOneTapNonceResponse,
  },
  googleOneTap: {
    method: 'POST',
    path: '/api/auth/google/one-tap',
    body: GoogleOneTapBody,
    response: GoogleOneTapResponse,
  },
  me: { method: 'GET', path: '/api/me', response: MeResponse },
  setAccountType: {
    method: 'PATCH',
    path: '/api/me/account-type',
    body: AccountTypeBody,
    response: OkResponse,
  },
  createSchool: {
    method: 'POST',
    path: '/api/schools',
    body: CreateSchoolBody,
    response: SchoolResponse,
  },
  getSchool: { method: 'GET', path: '/api/schools/:schoolId', response: SchoolResponse },
  listMembers: {
    method: 'GET',
    path: '/api/schools/:schoolId/members',
    query: MembersQuery,
    response: MembersResponse,
  },
  bankChapters: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/chapters',
    response: BankChaptersResponse,
  },
  bankQuestions: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/questions',
    query: BankQuestionsQuery,
    response: BankQuestionsResponse,
  },
  reviewChapters: {
    method: 'GET',
    path: '/api/review/chapters',
    response: ReviewChaptersResponse,
  },
  reviewQueue: {
    method: 'GET',
    path: '/api/review/queue',
    query: ReviewQueueQuery,
    response: ReviewQueueResponse,
  },
  submitReview: {
    method: 'POST',
    path: '/api/review/marks',
    body: SubmitReviewBody,
    response: ReviewMarkResponse,
  },
  myReviews: {
    method: 'GET',
    path: '/api/review/marks/mine',
    query: MyReviewsQuery,
    response: MyReviewsResponse,
  },
  editReview: {
    method: 'PATCH',
    path: '/api/review/marks/:markId',
    body: EditReviewBody,
    response: ReviewMarkResponse,
  },
  adminReviews: {
    method: 'GET',
    path: '/api/admin/reviews',
    query: AdminReviewsQuery,
    response: AdminReviewsResponse,
  },
  resolveReview: {
    method: 'POST',
    path: '/api/admin/reviews/:markId/status',
    body: ResolveReviewBody,
    response: ResolveReviewResponse,
  },
  adminEditQuestion: {
    method: 'PATCH',
    path: '/api/admin/questions/:questionId',
    body: AdminEditQuestionBody,
    response: AdminQuestionResponse,
  },
  adminReviewers: {
    method: 'GET',
    path: '/api/admin/reviewers',
    response: AdminReviewersResponse,
  },
  reviewerPayouts: {
    method: 'GET',
    path: '/api/admin/reviewers/:userId/payouts',
    response: PayoutsResponse,
  },
  recordPayout: {
    method: 'POST',
    path: '/api/admin/reviewers/:userId/payouts',
    body: RecordPayoutBody,
    response: PayoutResponse,
  },
  ...classTestRoutes,
  ...classTestWorkflowRoutes,
  ...onlineExamRoutes,
  ...onlineExamManageRoutes,
  ...studentRoutes,
  ...aiChatRoutes,
  ...aiSkillRoutes,
  ...aiOutputRoutes,
  ...mcpRoutes,
  ...settingsRoutes,
  ...mockTestRoutes,
  ...settingsExtraRoutes,
  ...paperPrintRoutes,
  ...paperResultRoutes,
  ...billingRoutes,
  ...billingManageRoutes,
  ...contentToolRoutes,
  ...contentAdminRoutes,
  ...demoRoutes,
  ...practiceRoutes,
  ...syllabusRoutes,
  ...reportExtraRoutes,
  ...platformSettingsRoutes,
  ...materialRoutes,
  ...referenceRoutes,
  ...blogRoutes,
  ...knowledgeRoutes,
  ...kbPromptRoutes,
  ...knowledgeGenRoutes,
  ...peopleRoutes,
  ...planTierRoutes,
  ...embeddingRoutes,
  ...qualityRoutes,
  ...adminLabRoutes,
  ...signupAttributionRoutes,
  ...accessTokenRoutes,
  ...businessOwnerRoutes,
  ...blogAiRoutes,
  ...bgJobRoutes,
  ...aiFileRoutes,
  ...ownQuestionRoutes,
  ...questionTableRoutes,
  ...questionEnrichRoutes,
  ...aiForgeRoutes,
} as const satisfies Record<string, RouteSpec>;

export type Routes = typeof routes;
export type ResponseOf<R extends RouteSpec> = z.output<R['response']>;
