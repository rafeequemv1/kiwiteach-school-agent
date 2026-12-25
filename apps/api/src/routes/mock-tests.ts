import type { TenantDb } from '@kiwiteach/db';
import {
  MockAttemptParams,
  MockSubmitBody,
  MockTestParams,
  routes,
  withoutAnswer,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asUser } from '../lib/tenant';
import { mockExam, submittedMock } from '../lib/test-attempts';
import { validate } from '../lib/validate';

/**
 * Mock tests inside the app. The same free tests, questions and attempt
 * history as the public site (`/api/content/mock-tests`), with typed answers
 * and a full review after submitting.
 */

const TEST_COLUMNS = [
  'id',
  'slug',
  'title',
  'description',
  'duration_minutes',
  'question_count',
  'marks_correct',
  'marks_wrong',
  'marks_unattempted',
  'database_id',
] as const;

type Option = { key: string; html: string };

function parseOptions(text: string | null): Option[] {
  if (!text) return [];
  try {
    const value: unknown = JSON.parse(text);
    if (!Array.isArray(value)) return [];
    return value.flatMap((o) =>
      o && typeof o === 'object' && 'key' in o && 'html' in o
        ? [{ key: String(o.key), html: String(o.html) }]
        : [],
    );
  } catch {
    return [];
  }
}

const sameKey = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

async function freeTest(db: TenantDb, testId: string) {
  const test = await db.query
    .selectFrom('b2c_mock_tests')
    .select(TEST_COLUMNS)
    .where('id', '=', testId)
    .where('is_published', '=', 1)
    .where('access_tier', '=', 'free')
    .executeTakeFirst();
  if (!test) throw new ApiError(404, 'test_not_available', 'Test not available.');
  return test;
}

function testOut(t: Awaited<ReturnType<typeof freeTest>>) {
  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    description: t.description,
    durationMinutes: t.duration_minutes,
    questionCount: t.question_count,
    marksCorrect: t.marks_correct,
    marksWrong: t.marks_wrong,
  };
}

async function questionsOf(db: TenantDb, testId: string) {
  const rows = await db.query
    .selectFrom('b2c_mock_test_questions')
    .select([
      'id',
      'stem_html',
      'options',
      'correct_key',
      'explanation_html',
      'subject_name',
      'chapter_name',
    ])
    .where('mock_test_id', '=', testId)
    .orderBy('sort_order')
    .orderBy('created_at')
    .execute();
  return rows.map((q) => {
    const options = parseOptions(q.options);
    const correct = options.findIndex((o) => sameKey(o.key, q.correct_key));
    return {
      keys: options.map((o) => o.key),
      subject: q.subject_name?.trim() || 'Other',
      question: {
        id: q.id,
        chapterId: q.chapter_name ?? '',
        kind: 'mcq' as const,
        difficulty: null,
        questionText: q.stem_html,
        options: options.map((o) => o.html),
        correctIndex: correct >= 0 ? correct : null,
        explanation: q.explanation_html,
        topicTag: q.chapter_name,
        figureUrl: null,
        stemImageUrls: {},
        optionImageUrls: {},
        figureLayout: 'auto',
        columnA: null,
        columnB: null,
      },
    };
  });
}

const attemptOut = (r: {
  id: string;
  submitted_at: string;
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  unattempted_count: number;
}) => ({
  id: r.id,
  submittedAt: r.submitted_at,
  score: r.score,
  maxScore: r.max_score,
  correct: r.correct_count,
  wrong: r.wrong_count,
  unattempted: r.unattempted_count,
});

const ATTEMPT_COLUMNS = [
  'id',
  'mock_test_id',
  'submitted_at',
  'score',
  'max_score',
  'correct_count',
  'wrong_count',
  'unattempted_count',
] as const;

export const mockTestRoutes = new Hono<AppEnv>()
  .get(routes.mockCatalog.path, async (c) => {
    const userId = c.var.user.id;
    const groups = await asUser(c, async (db) => {
      const [databases, tests, attempts] = await Promise.all([
        db.query
          .selectFrom('b2c_mock_databases')
          .select(['id', 'slug', 'name', 'description'])
          .where('is_active', '=', 1)
          .orderBy('sort_order')
          .execute(),
        db.query
          .selectFrom('b2c_mock_tests')
          .select(TEST_COLUMNS)
          .where('is_published', '=', 1)
          .where('access_tier', '=', 'free')
          .orderBy('sort_order')
          .execute(),
        db.query
          .selectFrom('b2c_mock_test_reports')
          .select(ATTEMPT_COLUMNS)
          .where('user_id', '=', userId)
          .orderBy('submitted_at', 'desc')
          .limit(500)
          .execute(),
      ]);
      return databases
        .map((d) => ({
          id: d.id,
          slug: d.slug,
          name: d.name,
          description: d.description,
          tests: tests
            .filter((t) => t.database_id === d.id)
            .map((t) => {
              const mine = attempts.filter((a) => a.mock_test_id === t.id);
              const last = mine[0];
              return {
                ...testOut(t),
                lastAttempt: last ? attemptOut(last) : null,
                attempts: mine.length,
              };
            }),
        }))
        .filter((g) => g.tests.length > 0);
    });
    return c.json(routes.mockCatalog.response.parse({ groups }));
  })

  .get(routes.mockHistory.path, async (c) => {
    const userId = c.var.user.id;
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('b2c_mock_test_reports as r')
        .innerJoin('b2c_mock_tests as t', 't.id', 'r.mock_test_id')
        .select([
          'r.id',
          'r.mock_test_id',
          'r.submitted_at',
          'r.score',
          'r.max_score',
          'r.correct_count',
          'r.wrong_count',
          'r.unattempted_count',
          't.title',
        ])
        .where('r.user_id', '=', userId)
        .orderBy('r.submitted_at', 'desc')
        .limit(100)
        .execute(),
    );
    const attempts = rows.map((r) => ({
      ...attemptOut(r),
      testId: r.mock_test_id,
      title: r.title,
    }));
    return c.json(routes.mockHistory.response.parse({ attempts }));
  })

  .get(routes.mockResult.path, validate('param', MockAttemptParams), async (c) => {
    const { attemptId } = c.req.valid('param');
    const userId = c.var.user.id;
    const body = await asUser(c, async (db) => {
      const attempt = await db.query
        .selectFrom('b2c_mock_test_reports')
        .select([...ATTEMPT_COLUMNS, 'answers', 'duration_seconds'])
        .where('id', '=', attemptId)
        .where('user_id', '=', userId)
        .executeTakeFirst();
      if (!attempt) throw new ApiError(404, 'mock_attempt_not_found', 'Attempt not found.');
      const test = await db.query
        .selectFrom('b2c_mock_tests')
        .select(['id', 'title', 'duration_minutes'])
        .where('id', '=', attempt.mock_test_id)
        .executeTakeFirstOrThrow();
      const answers = JSON.parse(attempt.answers) as Record<string, string | null>;
      const items = await questionsOf(db, test.id);
      const subjects = new Map<string, { correct: number; wrong: number; unattempted: number }>();
      const questions = items.map(({ keys, subject, question }) => {
        const key = answers[question.id] ?? null;
        const chosen = key === null ? -1 : keys.findIndex((k) => sameKey(k, key));
        const tally = subjects.get(subject) ?? { correct: 0, wrong: 0, unattempted: 0 };
        if (chosen < 0) tally.unattempted++;
        else if (chosen === question.correctIndex) tally.correct++;
        else tally.wrong++;
        subjects.set(subject, tally);
        return { ...question, chosen: chosen >= 0 ? chosen : null };
      });
      return {
        test: { id: test.id, title: test.title, durationMinutes: test.duration_minutes },
        result: { ...attemptOut(attempt), durationSeconds: attempt.duration_seconds },
        subjects: [...subjects].map(([subject, t]) => ({ subject, ...t })),
        questions,
      };
    });
    return c.json(routes.mockResult.response.parse(body));
  })

  .get(routes.mockPaper.path, validate('param', MockTestParams), async (c) => {
    const { testId } = c.req.valid('param');
    const body = await asUser(c, async (db) => {
      const test = await freeTest(db, testId);
      const items = await questionsOf(db, testId);
      return {
        test: testOut(test),
        questions: items.map(({ question }) => withoutAnswer(question)),
      };
    });
    return c.json(routes.mockPaper.response.parse(body));
  })

  .post(
    routes.mockSubmit.path,
    validate('param', MockTestParams),
    validate('json', MockSubmitBody),
    async (c) => {
      const { testId } = c.req.valid('param');
      const { answers, durationSeconds } = c.req.valid('json');
      const userId = c.var.user.id;
      const id = crypto.randomUUID();
      await asUser(c, async (db) => {
        const test = await freeTest(db, testId);
        const items = await questionsOf(db, testId);
        let correct = 0;
        let wrong = 0;
        let unattempted = 0;
        // Stored as option keys ("B"), as the public site stores them.
        const keyed: Record<string, string> = {};
        for (const { keys, question } of items) {
          const index = answers[question.id];
          const key = index === undefined ? undefined : keys[index];
          if (key === undefined) unattempted++;
          else {
            keyed[question.id] = key;
            if (index === question.correctIndex) correct++;
            else wrong++;
          }
        }
        const score =
          correct * test.marks_correct +
          wrong * test.marks_wrong +
          unattempted * test.marks_unattempted;
        const now = new Date();
        const maxScore = items.length * test.marks_correct;
        const taken = submittedMock(
          userId,
          { id: testId, title: test.title, exam: await mockExam(db, test.database_id) },
          { questions: items.length, correct, wrong, score, maxScore, durationSeconds },
        );
        await db.batch([
          db.query.insertInto('b2c_mock_test_reports').values({
            id,
            user_id: userId,
            mock_test_id: testId,
            started_at: new Date(now.getTime() - durationSeconds * 1000).toISOString(),
            submitted_at: now.toISOString(),
            duration_seconds: durationSeconds,
            score,
            max_score: maxScore,
            correct_count: correct,
            wrong_count: wrong,
            unattempted_count: unattempted,
            answers: JSON.stringify(keyed),
            status: 'submitted',
          }),
          db.query.insertInto('test_attempts').values(taken),
        ]);
      });
      return c.json(routes.mockSubmit.response.parse({ attemptId: id }), 201);
    },
  );
