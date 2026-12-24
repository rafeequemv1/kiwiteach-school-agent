import type { TenantDb } from '@kiwiteach/db';
import { Hono } from 'hono';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { MOCK_PREVIEW_COUNT, neetMock, neetMockList } from '../lib/neet-mocks';
import { neetTest, neetTestList } from '../lib/neet-tests';
import {
  DEFAULT_EXAM,
  filterOptions,
  practiceQuestions,
  questionsById,
  yearCounts,
  yearQuestions,
} from '../lib/pyq-public';
import { asUser, asVisitor } from '../lib/tenant';
import { mockExam, submittedMock } from '../lib/test-attempts';

/**
 * Shared exam content: past papers (from the question store, lib/pyq-public.ts;
 * ?exam= picks the exam, NEET by default) and the public mock tests. The answers behave as the old database functions did:
 *
 *   /api/public/...   anyone (year counts, mock lists, the 3-question preview)
 *   /api/content/...  signed in (full papers, full mocks, submitting a mock)
 *
 * Answer keys never leave the server for mocks; they are scored here.
 */

const Uuid = z.uuid();
const ExamSlug = z.string().regex(/^[a-z0-9-]{2,40}$/);
const Year = z.coerce.number().int().min(2000).max(2100);
const Limit = (fallback: number, max: number) =>
  z.coerce
    .number()
    .int()
    .catch(fallback)
    .transform((n) => Math.max(1, Math.min(n, max)));

const PREVIEW_QUESTIONS = 3;
const PUBLIC_CACHE = 'public, max-age=300';
/** How many questions of a past paper a signed-out visitor can attend. */
const PYQ_PREVIEW_COUNT = 10;

const parseJson = (text: string | null): unknown => (text === null ? null : JSON.parse(text));
const bool = (n: number) => n === 1;

function param<T>(schema: z.ZodType<T>, value: unknown, what: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(400, 'bad_request', `Invalid ${what}.`);
  return parsed.data;
}

const MOCK_TEST_COLUMNS = [
  'id',
  'database_id',
  'title',
  'description',
  'duration_minutes',
  'question_count',
  'marks_correct',
  'marks_wrong',
  'marks_unattempted',
  'access_tier',
  'is_published',
  'sort_order',
  'slug',
] as const;

type MockTestRow = Awaited<ReturnType<typeof findMockTest>>;

function findMockTest(db: TenantDb, key: string) {
  const column = Uuid.safeParse(key).success ? 'id' : 'slug';
  return db.query
    .selectFrom('b2c_mock_tests')
    .select(MOCK_TEST_COLUMNS)
    .where(column, '=', key)
    .where('is_published', '=', 1)
    .executeTakeFirst();
}

const mockTestOut = (t: NonNullable<MockTestRow>) => ({ ...t, is_published: bool(t.is_published) });

async function mockQuestions(db: TenantDb, testId: string, preview: boolean) {
  const rows = await db.query
    .selectFrom('b2c_mock_test_questions')
    .select([
      'id',
      'sort_order',
      'stem_html',
      'options',
      'class_name',
      'subject_name',
      'chapter_name',
    ])
    .where('mock_test_id', '=', testId)
    .orderBy('sort_order')
    .orderBy('created_at')
    .execute();
  return rows.map((q) => {
    const open = !preview || q.sort_order <= PREVIEW_QUESTIONS;
    return { ...q, stem_html: open ? q.stem_html : '', options: open ? parseJson(q.options) : [] };
  });
}

async function freeMockTest(db: TenantDb, testId: string) {
  const test = await findMockTest(db, testId);
  if (test?.access_tier !== 'free') {
    throw new ApiError(404, 'test_not_available', 'Test not available.');
  }
  return test;
}

const SubmitBody = z.strictObject({
  answers: z
    .record(z.string().max(64), z.string().max(16))
    .refine((a) => Object.keys(a).length <= 500),
  startedAt: z.iso.datetime({ offset: true }).nullish(),
  durationSeconds: z
    .number()
    .int()
    .min(0)
    .max(7 * 24 * 3600)
    .nullish(),
});

export const contentRoutes = new Hono<AppEnv>()
  // ---- public ----------------------------------------------------------
  // NEET full mocks made of past-paper questions (lib/neet-mocks.ts).
  .get('/api/public/neet-mocks', (c) => {
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(neetMockList());
  })
  .get('/api/public/neet-mocks/:slug/preview', async (c) => {
    const mock = neetMock(c.req.param('slug'));
    if (!mock) throw new ApiError(404, 'test_not_available', 'Test not available.');
    const rows = await asVisitor(c, (db) =>
      questionsById(db, DEFAULT_EXAM, mock.ids.slice(0, MOCK_PREVIEW_COUNT)),
    );
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  // NEET chapter and subject tests made of past-paper questions (lib/neet-tests.ts).
  .get('/api/public/neet-tests', (c) => {
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(neetTestList());
  })
  .get('/api/public/neet-tests/:slug/preview', async (c) => {
    const test = neetTest(c.req.param('slug'));
    if (!test) throw new ApiError(404, 'test_not_available', 'Test not available.');
    const rows = await asVisitor(c, (db) =>
      questionsById(db, DEFAULT_EXAM, test.ids.slice(0, MOCK_PREVIEW_COUNT)),
    );
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  .get('/api/public/pyq/year-counts', async (c) => {
    const min = param(Year.catch(2011), c.req.query('min') ?? 2011, 'year');
    const max = param(Year.catch(2026), c.req.query('max') ?? 2026, 'year');
    const exam = param(ExamSlug, c.req.query('exam') ?? DEFAULT_EXAM, 'exam');
    const rows = await asVisitor(c, (db) => yearCounts(db, exam, min, max));
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  // A free taste of a past paper: its first questions, in paper order, for
  // visitors who have not signed in. The whole paper stays behind sign-in.
  .get('/api/public/pyq/years/:year/preview', async (c) => {
    const year = param(Year, c.req.param('year'), 'year');
    const exam = param(ExamSlug, c.req.query('exam') ?? DEFAULT_EXAM, 'exam');
    const rows = await asVisitor(c, (db) => yearQuestions(db, exam, year, PYQ_PREVIEW_COUNT));
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  .get('/api/public/mock-databases', async (c) => {
    const rows = await asVisitor(c, (db) =>
      db.query
        .selectFrom('b2c_mock_databases')
        .select(['id', 'slug', 'name', 'description', 'sort_order'])
        .where('is_active', '=', 1)
        .orderBy('sort_order')
        .execute(),
    );
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  .get('/api/public/mock-databases/:slug', async (c) => {
    const slug = param(z.string().min(1).max(200), c.req.param('slug'), 'database');
    const row = await asVisitor(c, (db) =>
      db.query
        .selectFrom('b2c_mock_databases')
        .select(['id', 'slug', 'name', 'description', 'sort_order'])
        .where('slug', '=', slug)
        .where('is_active', '=', 1)
        .executeTakeFirst(),
    );
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(row ?? null);
  })
  .get('/api/public/mock-databases/:id/tests', async (c) => {
    const id = param(Uuid, c.req.param('id'), 'database');
    const rows = await asVisitor(c, (db) =>
      db.query
        .selectFrom('b2c_mock_tests')
        .select(MOCK_TEST_COLUMNS)
        .where('database_id', '=', id)
        .where('is_published', '=', 1)
        .orderBy('sort_order')
        .execute(),
    );
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows.map(mockTestOut));
  })
  .get('/api/public/mock-tests/:key', async (c) => {
    const key = param(z.string().min(1).max(200), c.req.param('key'), 'test');
    const test = await asVisitor(c, (db) => findMockTest(db, key));
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(test ? mockTestOut(test) : null);
  })
  .get('/api/public/mock-tests/:id/preview', async (c) => {
    const id = param(Uuid, c.req.param('id'), 'test');
    const rows = await asVisitor(c, async (db) =>
      (await findMockTest(db, id)) ? mockQuestions(db, id, true) : [],
    );
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  // ---- signed in ---------------------------------------------------------
  .get('/api/content/neet-mocks/:slug', async (c) => {
    const mock = neetMock(c.req.param('slug'));
    if (!mock) throw new ApiError(404, 'test_not_available', 'Test not available.');
    return c.json(await asUser(c, (db) => questionsById(db, DEFAULT_EXAM, mock.ids)));
  })
  .get('/api/content/neet-tests/:slug', async (c) => {
    const test = neetTest(c.req.param('slug'));
    if (!test) throw new ApiError(404, 'test_not_available', 'Test not available.');
    return c.json(await asUser(c, (db) => questionsById(db, DEFAULT_EXAM, test.ids)));
  })
  .get('/api/content/pyq/filter-options', async (c) => {
    const exam = param(ExamSlug, c.req.query('exam') ?? DEFAULT_EXAM, 'exam');
    const options = await asUser(c, (db) => filterOptions(db, exam));
    // The same for everyone signed in, and it changes only with new content.
    c.header('Cache-Control', 'private, max-age=300');
    return c.json(options);
  })
  .get('/api/content/pyq/practice', async (c) => {
    const year = c.req.query('year') ? param(Year, c.req.query('year'), 'year') : null;
    const subject = c.req.query('subject')?.slice(0, 80) || null;
    const limit = param(Limit(25, 100), c.req.query('limit') ?? 25, 'limit');
    const exam = param(ExamSlug, c.req.query('exam') ?? DEFAULT_EXAM, 'exam');
    const rows = await asUser(c, (db) => practiceQuestions(db, exam, { year, subject }, limit));
    return c.json(rows);
  })
  .get('/api/content/pyq/years/:year', async (c) => {
    const year = param(Year, c.req.param('year'), 'year');
    const limit = param(Limit(300, 500), c.req.query('limit') ?? 300, 'limit');
    const exam = param(ExamSlug, c.req.query('exam') ?? DEFAULT_EXAM, 'exam');
    const rows = await asUser(c, (db) => yearQuestions(db, exam, year, limit));
    return c.json(rows);
  })
  // A whole past paper as a printable PDF (made from the checked copy). Signed-in users only,
  // like the full paper itself; the files sit outside PUBLIC_BUCKETS so /files never serves them.
  .get('/api/content/pyq/pdf/:exam/:year', async (c) => {
    const exam = param(ExamSlug, c.req.param('exam'), 'exam');
    const year = param(Year, c.req.param('year'), 'year');
    const object = await c.env.FILES.get(`pyq-pdf/${exam}-${year}.pdf`);
    if (!object) throw new ApiError(404, 'not_found', 'This paper has no PDF yet.');
    const name = `${exam === 'iiser-iat' ? 'IISER-IAT' : 'NEET'}-${year}-question-paper-KiwiTeach.pdf`;
    const download = c.req.query('download') === '1';
    return new Response(object.body, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${name}"`,
        'cache-control': 'private, max-age=3600',
        etag: object.httpEtag,
        'x-content-type-options': 'nosniff',
      },
    });
  })
  .get('/api/content/mock-tests/:id/questions', async (c) => {
    const id = param(Uuid, c.req.param('id'), 'test');
    const rows = await asUser(c, async (db) => {
      await freeMockTest(db, id);
      return mockQuestions(db, id, false);
    });
    return c.json(rows);
  })
  .post('/api/content/mock-tests/:id/attempts', async (c) => {
    const id = param(Uuid, c.req.param('id'), 'test');
    const body = param(SubmitBody, await c.req.json().catch(() => null), 'answers');
    const userId = c.var.user.id;
    const report = await asUser(c, async (db) => {
      const test = await freeMockTest(db, id);
      const keys = await db.query
        .selectFrom('b2c_mock_test_questions')
        .select(['id', 'correct_key'])
        .where('mock_test_id', '=', id)
        .execute();
      let correct = 0;
      let wrong = 0;
      let unattempted = 0;
      let score = 0;
      for (const q of keys) {
        const answer = body.answers[q.id]?.trim() || null;
        if (answer === null) {
          unattempted++;
          score += test.marks_unattempted;
        } else if (q.correct_key !== null && answer.toLowerCase() === q.correct_key.toLowerCase()) {
          correct++;
          score += test.marks_correct;
        } else {
          wrong++;
          score += test.marks_wrong;
        }
      }
      const row = {
        id: crypto.randomUUID(),
        user_id: userId,
        mock_test_id: id,
        started_at: body.startedAt ?? new Date().toISOString(),
        submitted_at: new Date().toISOString(),
        duration_seconds: body.durationSeconds ?? null,
        score,
        max_score: keys.length * test.marks_correct,
        correct_count: correct,
        wrong_count: wrong,
        unattempted_count: unattempted,
        answers: JSON.stringify(body.answers),
        status: 'submitted' as const,
      };
      const taken = submittedMock(
        userId,
        { id, title: test.title, exam: await mockExam(db, test.database_id) },
        {
          questions: keys.length,
          correct,
          wrong,
          score,
          maxScore: row.max_score,
          durationSeconds: row.duration_seconds ?? 0,
        },
      );
      await db.batch([
        db.query.insertInto('b2c_mock_test_reports').values(row),
        db.query.insertInto('test_attempts').values(taken),
      ]);
      return { ...row, answers: body.answers };
    });
    return c.json(report, 201);
  });
