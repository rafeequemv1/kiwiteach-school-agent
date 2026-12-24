import type { TenantDb } from '@kiwiteach/db';
import {
  AdminChatParams,
  AdminChatsQuery,
  routes,
  TestHistoryQuery,
  USAGE_PAGE,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** Admin > Test history and Admin > Users > AI chats: operators read, nothing is changed here. */

const OPERATOR = ['operator'] as const;
const WEEK = 7 * 86_400;
const TOP_TESTS = 10;
const MAX_MESSAGES = 500;

const like = (text: string) => `%${text.toLowerCase().replace(/[\\%_]/g, '')}%`;

/** Matches the person's email or name, or the title of the chat or test. */
const matching = (q: string) =>
  sql<boolean>`(u.email like ${like(q)} or lower(u.display_name) like ${like(q)} or lower(a.title) like ${like(q)})`;

async function testTotals(db: TenantDb) {
  const weekAgo = Math.floor(Date.now() / 1000) - WEEK;
  const [totals, exams, top] = await Promise.all([
    db.query
      .selectFrom('test_attempts')
      .select(({ fn }) => [
        fn.countAll<number>().as('started'),
        fn.count<number>('submitted_at').as('submitted'),
        fn.count<number>('user_id').distinct().as('people'),
        sql<number>`coalesce(sum(started_at >= ${weekAgo}), 0)`.as('week'),
      ])
      .executeTakeFirstOrThrow(),
    db.query
      .selectFrom('test_attempts as a')
      .leftJoin('exams as e', 'e.slug', 'a.exam')
      .select(({ fn }) => ['a.exam as id', 'e.name as name', fn.countAll<number>().as('n')])
      .groupBy(['a.exam', 'e.name'])
      .orderBy('n', 'desc')
      .execute(),
    db.query
      .selectFrom('test_attempts')
      .select(({ fn }) => [
        'exam',
        'kind',
        'test_key',
        'title',
        fn.countAll<number>().as('n'),
        fn.count<number>('user_id').distinct().as('people'),
      ])
      .groupBy(['exam', 'kind', 'test_key', 'title'])
      .orderBy('n', 'desc')
      .orderBy('title')
      .limit(TOP_TESTS)
      .execute(),
  ]);
  return {
    totals: {
      started: Number(totals.started),
      submitted: Number(totals.submitted),
      people: Number(totals.people),
      week: Number(totals.week),
    },
    exams: exams.map((e) => ({ id: e.id, name: e.name ?? e.id, count: Number(e.n) })),
    top: top.map((r) => ({
      id: `${r.exam}/${r.kind}/${r.test_key}/${r.title}`,
      title: r.title,
      count: Number(r.n),
      people: Number(r.people),
    })),
  };
}

const chatRows = (db: TenantDb) =>
  db.query
    .selectFrom('ai_chats as a')
    .innerJoin('users as u', 'u.id', 'a.user_id')
    .innerJoin('schools as s', 's.id', 'a.school_id')
    .select([
      'a.id',
      'a.title',
      'a.user_id',
      'u.email',
      'u.display_name',
      'u.account_type',
      's.name as school_name',
      'a.created_at',
      'a.updated_at',
    ]);
type ChatRow = Awaited<ReturnType<ReturnType<typeof chatRows>['execute']>>[number];

const chatOut = (r: ChatRow, messages: number) => ({
  id: r.id,
  title: r.title,
  userId: r.user_id,
  email: r.email,
  displayName: r.display_name,
  accountType: r.account_type,
  schoolName: r.school_name,
  messages,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const adminUsageApiRoutes = new Hono<AppEnv>()
  .get(routes.testHistory.path, validate('query', TestHistoryQuery), async (c) => {
    const { exam, kind, q, offset } = c.req.valid('query');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      const base = () => {
        let query = db.query
          .selectFrom('test_attempts as a')
          .innerJoin('users as u', 'u.id', 'a.user_id')
          .leftJoin('exams as e', 'e.slug', 'a.exam');
        if (exam) query = query.where('a.exam', '=', exam);
        if (kind) query = query.where('a.kind', '=', kind);
        if (q) {
          query = query.where(matching(q));
        }
        return query;
      };
      const [summary, count, rows] = await Promise.all([
        testTotals(db),
        base()
          .select(({ fn }) => fn.countAll<number>().as('n'))
          .executeTakeFirstOrThrow(),
        base()
          .select([
            'a.id',
            'a.user_id',
            'u.email',
            'u.display_name',
            'u.account_type',
            'a.exam',
            'e.name as exam_name',
            'a.kind',
            'a.title',
            'a.question_count',
            'a.correct_count',
            'a.wrong_count',
            'a.score',
            'a.max_score',
            'a.duration_seconds',
            'a.started_at',
            'a.submitted_at',
          ])
          .orderBy('a.started_at', 'desc')
          .orderBy('a.id')
          .limit(USAGE_PAGE)
          .offset(offset)
          .execute(),
      ]);
      return {
        ...summary,
        total: Number(count.n),
        attempts: rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          email: r.email,
          displayName: r.display_name,
          accountType: r.account_type,
          exam: r.exam,
          examName: r.exam_name ?? r.exam,
          kind: r.kind,
          title: r.title,
          questionCount: r.question_count,
          correct: r.correct_count,
          wrong: r.wrong_count,
          score: r.score,
          maxScore: r.max_score,
          durationSeconds: r.duration_seconds,
          startedAt: r.started_at,
          submittedAt: r.submitted_at,
        })),
      };
    });
    return c.json(routes.testHistory.response.parse(body));
  })

  .get(routes.adminChats.path, validate('query', AdminChatsQuery), async (c) => {
    const { q, offset } = c.req.valid('query');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      const matches = db.query
        .selectFrom('ai_chats as a')
        .innerJoin('users as u', 'u.id', 'a.user_id')
        .select(({ fn }) => fn.countAll<number>().as('n'));
      const [count, rows] = await Promise.all([
        (q ? matches.where(matching(q)) : matches).executeTakeFirstOrThrow(),
        (q ? chatRows(db).where(matching(q)) : chatRows(db))
          .orderBy('a.updated_at', 'desc')
          .orderBy('a.id')
          .limit(USAGE_PAGE)
          .offset(offset)
          .execute(),
      ]);
      const sizes = rows.length
        ? await db.query
            .selectFrom('ai_messages')
            .select(({ fn }) => ['chat_id', fn.countAll<number>().as('n')])
            .where(
              'chat_id',
              'in',
              rows.map((r) => r.id),
            )
            .groupBy('chat_id')
            .execute()
        : [];
      const size = new Map(sizes.map((s) => [s.chat_id, Number(s.n)]));
      return { total: Number(count.n), chats: rows.map((r) => chatOut(r, size.get(r.id) ?? 0)) };
    });
    return c.json(routes.adminChats.response.parse(body));
  })

  .get(routes.adminChat.path, validate('param', AdminChatParams), async (c) => {
    const { chatId } = c.req.valid('param');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      const chat = await chatRows(db).where('a.id', '=', chatId).executeTakeFirst();
      if (!chat) throw new ApiError(404, 'chat_not_found', 'That chat no longer exists.');
      const [count, rows] = await Promise.all([
        db.query
          .selectFrom('ai_messages')
          .select(({ fn }) => fn.countAll<number>().as('n'))
          .where('chat_id', '=', chatId)
          .executeTakeFirstOrThrow(),
        db.query
          .selectFrom('ai_messages')
          .select(['id', 'role', 'content', 'created_at'])
          .where('chat_id', '=', chatId)
          .orderBy('id', 'desc')
          .limit(MAX_MESSAGES)
          .execute(),
      ]);
      const total = Number(count.n);
      return {
        chat: chatOut(chat, total),
        truncated: total > rows.length,
        messages: rows.reverse().map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          createdAt: m.created_at,
        })),
      };
    });
    return c.json(routes.adminChat.response.parse(body));
  });
