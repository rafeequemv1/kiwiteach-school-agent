import { routes, TestAttemptParams, TestFinishBody, TestStartBody } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { IAT_EXAM, iatTest } from '../lib/iat-tests';
import { neetMock } from '../lib/neet-mocks';
import { neetTest } from '../lib/neet-tests';
import { DEFAULT_EXAM } from '../lib/pyq-public';
import { asUser } from '../lib/tenant';
import { finishAttempt, type OpenedTest, openAttempt } from '../lib/test-attempts';
import { validate } from '../lib/validate';

/**
 * Keeps a note of each test a signed-in person opens and submits on the site
 * (past papers, full mocks, chapter tests), for Admin > Test history.
 */
export const testAttemptRoutes = new Hono<AppEnv>()
  .post(routes.startTest.path, validate('json', TestStartBody), async (c) => {
    const body = c.req.valid('json');
    const attemptId = await asUser(c, async (db) => {
      let test: OpenedTest;
      if (body.kind === 'pyq') {
        const exam = await db.query
          .selectFrom('exams')
          .select('name')
          .where('slug', '=', body.exam)
          .executeTakeFirst();
        if (!exam) throw new ApiError(404, 'test_not_available', 'Test not available.');
        const paper = body.paper ? ` · ${body.paper}` : '';
        test = {
          kind: 'pyq',
          exam: body.exam,
          key: String(body.year),
          title: `${exam.name} ${body.year}${paper}`,
          questionCount: body.questionCount,
        };
      } else {
        const iat = iatTest(body.slug);
        const found = iat ?? (body.kind === 'mock' ? neetMock(body.slug) : neetTest(body.slug));
        if (!found) throw new ApiError(404, 'test_not_available', 'Test not available.');
        test = {
          kind: iat ? (iat.kind === 'full' ? 'mock' : 'test') : body.kind,
          exam: iat ? IAT_EXAM : DEFAULT_EXAM,
          key: found.slug,
          title: found.title,
          questionCount: found.ids.length,
        };
      }
      return openAttempt(db, c.var.user.id, test);
    });
    return c.json(routes.startTest.response.parse({ attemptId }), 201);
  })
  .post(
    routes.finishTest.path,
    validate('param', TestAttemptParams),
    validate('json', TestFinishBody),
    async (c) => {
      const { attemptId } = c.req.valid('param');
      const saved = await asUser(c, (db) =>
        finishAttempt(db, c.var.user.id, attemptId, c.req.valid('json')),
      );
      if (!saved) throw new ApiError(404, 'mock_attempt_not_found', 'Attempt not found.');
      return c.json({ ok: true as const });
    },
  );
