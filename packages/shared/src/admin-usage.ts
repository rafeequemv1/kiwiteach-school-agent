import * as z from 'zod';
import type { RouteSpec } from './contract';

/** What people do: every test they took, and their AI chats. For operators only. */

export const TEST_KINDS = ['pyq', 'mock', 'test'] as const;
export const USAGE_PAGE = 50;

const Offset = z.coerce.number().int().min(0).max(1_000_000).default(0);
const Search = z.string().trim().max(100).optional();
const AccountType = z.enum(['student', 'teacher']);
const Person = {
  userId: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  accountType: AccountType.nullable(),
};

/** Sent by the site when a signed-in person opens a test. */
export const TestStartBody = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('pyq'),
    exam: z.string().regex(/^[a-z0-9-]{2,40}$/),
    year: z.number().int().min(2000).max(2100),
    /** Which paper, when a year has more than one. */
    paper: z.string().trim().max(80).optional(),
    questionCount: z.number().int().min(1).max(500),
  }),
  z.strictObject({
    kind: z.enum(['mock', 'test']),
    slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  }),
]);

export const TestFinishBody = z.strictObject({
  correct: z.number().int().min(0).max(500),
  wrong: z.number().int().min(0).max(500),
  durationSeconds: z
    .number()
    .int()
    .min(0)
    .max(7 * 24 * 3600),
});

export const TestAttemptParams = z.object({ attemptId: z.uuid() });

export const TestHistoryQuery = z.object({
  exam: z.string().max(40).optional(),
  kind: z.enum(TEST_KINDS).optional(),
  q: Search,
  offset: Offset,
});

export const TestAttemptRow = z.object({
  id: z.string(),
  ...Person,
  exam: z.string(),
  examName: z.string(),
  kind: z.enum(TEST_KINDS),
  title: z.string(),
  questionCount: z.number(),
  correct: z.number().nullable(),
  wrong: z.number().nullable(),
  score: z.number().nullable(),
  maxScore: z.number().nullable(),
  durationSeconds: z.number().nullable(),
  startedAt: z.number(),
  submittedAt: z.number().nullable(),
});
export type TestAttemptRow = z.infer<typeof TestAttemptRow>;

export const TestHistoryResponse = z.object({
  /** Totals and graphs count every test ever taken; the filters below only change the list. */
  totals: z.object({
    started: z.number(),
    submitted: z.number(),
    people: z.number(),
    week: z.number(),
  }),
  exams: z.array(z.object({ id: z.string(), name: z.string(), count: z.number() })),
  /** The tests taken most. */
  top: z.array(
    z.object({ id: z.string(), title: z.string(), count: z.number(), people: z.number() }),
  ),
  total: z.number(),
  attempts: z.array(TestAttemptRow),
});

export const AdminChatsQuery = z.object({ q: Search, offset: Offset });
export const AdminChatParams = z.object({ chatId: z.uuid() });

export const AdminChatRow = z.object({
  id: z.string(),
  title: z.string(),
  ...Person,
  schoolName: z.string(),
  messages: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type AdminChatRow = z.infer<typeof AdminChatRow>;

export const AdminChatsResponse = z.object({
  total: z.number(),
  chats: z.array(AdminChatRow),
});

export const AdminChatResponse = z.object({
  chat: AdminChatRow,
  /** Older messages than these were left out. */
  truncated: z.boolean(),
  messages: z.array(
    z.object({
      id: z.number(),
      role: z.enum(['user', 'assistant']),
      content: z.string(),
      createdAt: z.number(),
    }),
  ),
});

export const adminUsageRoutes = {
  startTest: {
    method: 'POST',
    path: '/api/me/tests',
    body: TestStartBody,
    response: z.object({ attemptId: z.string() }),
  },
  finishTest: {
    method: 'POST',
    path: '/api/me/tests/:attemptId/finish',
    body: TestFinishBody,
    response: z.object({ ok: z.literal(true) }),
  },
  testHistory: {
    method: 'GET',
    path: '/api/admin/test-history',
    query: TestHistoryQuery,
    response: TestHistoryResponse,
  },
  adminChats: {
    method: 'GET',
    path: '/api/admin/ai-chats',
    query: AdminChatsQuery,
    response: AdminChatsResponse,
  },
  adminChat: {
    method: 'GET',
    path: '/api/admin/ai-chats/:chatId',
    response: AdminChatResponse,
  },
} as const satisfies Record<string, RouteSpec>;
