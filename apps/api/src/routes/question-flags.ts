import type { TenantDb } from '@kiwiteach/db';
import {
  AdminFlagsQuery,
  FLAG_PAGE,
  FlagQuestionBody,
  FlagQuestionParams,
  routes,
  SettleFlagsBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { flagQuestion } from '../lib/question-flags';
import { asPlatform, asUser } from '../lib/tenant';
import { validate } from '../lib/validate';

/** Flags on questions: anyone signed in raises them, operators read and settle them. */

const OPERATOR = ['operator'] as const;

const flagged = (db: TenantDb) =>
  db.query
    .selectFrom('question_user_flags as f')
    .innerJoin('questions as q', 'q.id', 'f.question_id');

/** The questions on one page, each with its flags of that status. */
async function flagPage(db: TenantDb, status: 'open' | 'done', page: { question_id: string }[]) {
  const ids = page.map((r) => r.question_id);
  if (ids.length === 0) return [];
  const [questions, flags] = await Promise.all([
    db.query
      .selectFrom('questions as q')
      .innerJoin('exams as e', 'e.id', 'q.exam_id')
      .leftJoin('chapters as ch', 'ch.id', 'q.chapter_id')
      .select([...QUESTION_COLUMNS, 'e.name as exam_name', 'ch.name as chapter_name'])
      .where('q.id', 'in', ids)
      .execute(),
    db.query
      .selectFrom('question_user_flags as f')
      .innerJoin('users as u', 'u.id', 'f.user_id')
      .select([
        'f.id',
        'f.question_id',
        'f.reason',
        'f.note',
        'f.created_at',
        'u.email',
        'u.display_name',
        'u.account_type',
      ])
      .where('f.question_id', 'in', ids)
      .where('f.status', '=', status)
      .orderBy('f.created_at', 'desc')
      .limit(500)
      .execute(),
  ]);
  const byId = new Map(questions.map((q) => [q.id, q]));
  return ids.flatMap((id) => {
    const q = byId.get(id);
    if (!q) return [];
    return [
      {
        question: toBankQuestion(q),
        examName: q.exam_name,
        chapterName: q.chapter_name,
        flags: flags
          .filter((f) => f.question_id === id)
          .map((f) => ({
            id: f.id,
            reason: f.reason,
            note: f.note,
            email: f.email,
            displayName: f.display_name,
            accountType: f.account_type,
            createdAt: f.created_at,
          })),
      },
    ];
  });
}

export const questionFlagApiRoutes = new Hono<AppEnv>()
  .post(routes.flagQuestion.path, validate('json', FlagQuestionBody), async (c) => {
    const flag = c.req.valid('json');
    await asUser(c, (db) => flagQuestion(db, c.var.user.id, flag));
    return c.json({ ok: true as const });
  })

  .get(routes.adminFlags.path, validate('query', AdminFlagsQuery), async (c) => {
    const { status, exam, reason, offset } = c.req.valid('query');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      let base = flagged(db).where('f.status', '=', status);
      if (exam) base = base.where('q.exam_id', '=', exam);
      if (reason) base = base.where('f.reason', '=', reason);
      const [page, total, counts, exams] = await Promise.all([
        base
          .select(({ fn }) => ['f.question_id', fn.max('f.created_at').as('latest')])
          .groupBy('f.question_id')
          .orderBy('latest', 'desc')
          .orderBy('f.question_id')
          .limit(FLAG_PAGE)
          .offset(offset)
          .execute(),
        base
          .select(({ fn }) => fn.count<number>('f.question_id').distinct().as('n'))
          .executeTakeFirstOrThrow(),
        db.query
          .selectFrom('question_user_flags')
          .select(({ fn }) => ['status', fn.count<number>('question_id').distinct().as('n')])
          .groupBy('status')
          .execute(),
        flagged(db)
          .innerJoin('exams as e', 'e.id', 'q.exam_id')
          .select(['e.id', 'e.name'])
          .distinct()
          .orderBy('e.name')
          .execute(),
      ]);
      const count = (s: string) => Number(counts.find((r) => r.status === s)?.n ?? 0);
      return {
        questions: await flagPage(db, status, page),
        total: Number(total.n),
        counts: { open: count('open'), done: count('done') },
        exams,
      };
    });
    return c.json(routes.adminFlags.response.parse(body));
  })

  .post(
    routes.settleFlags.path,
    validate('param', FlagQuestionParams),
    validate('json', SettleFlagsBody),
    async (c) => {
      const { questionId } = c.req.valid('param');
      const { status } = c.req.valid('json');
      const done = status === 'done';
      await asPlatform(c, OPERATOR, (db) =>
        db.query
          .updateTable('question_user_flags')
          .set({
            status,
            resolved_at: done ? Math.floor(Date.now() / 1000) : null,
            resolved_by: done ? c.var.user.id : null,
          })
          .where('question_id', '=', questionId)
          .where('status', '!=', status)
          .execute(),
      );
      return c.json({ ok: true as const });
    },
  );
