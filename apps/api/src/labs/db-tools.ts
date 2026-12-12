import type { TenantDb } from '@kiwiteach/db';
import type { DbAssistantTool } from '@kiwiteach/shared';
import { sql } from 'kysely';
import * as z from 'zod';
import type { ToolSpec } from '../ai/model';

/**
 * The DB assistant's only way to the data (operators, Admin → DB assistant):
 * a fixed set of read-only, aggregated queries through the tenant guard with
 * an operator scope. The model picks a tool and its few bounded arguments;
 * it never writes SQL. No emails or names of people leave these tools.
 */

const DAY = 86400;
const MAX_ROWS = 60;
const nowSec = () => Math.floor(Date.now() / 1000);
const num = (v: unknown) => Number(v ?? 0);

interface DbTool<A extends z.ZodType> {
  name: DbAssistantTool;
  description: string;
  parameters: ToolSpec['parameters'];
  args: A;
  run(db: TenantDb, args: z.infer<A>): Promise<Record<string, unknown>[]>;
}

const tool = <A extends z.ZodType>(t: DbTool<A>) => t;

const schoolCounts = tool({
  name: 'school_counts',
  description:
    'Schools with their active members by role (owners, admins, teachers, students), biggest first. Use for questions about schools, staff or student numbers.',
  parameters: {
    type: 'object',
    properties: {
      limit: { type: 'integer', description: 'How many schools, 1 to 50 (default 20).' },
    },
  },
  args: z.object({ limit: z.coerce.number().int().min(1).max(50).catch(20).default(20) }),
  async run(db, { limit }) {
    const roleSum = (role: string) =>
      sql<number>`sum(case when m.role = ${role} and m.status = 'active' then 1 else 0 end)`;
    const rows = await db.query
      .selectFrom('schools as s')
      .leftJoin('memberships as m', 'm.school_id', 's.id')
      .select([
        's.name',
        's.created_at',
        roleSum('owner').as('owners'),
        roleSum('admin').as('admins'),
        roleSum('teacher').as('teachers'),
        roleSum('student').as('students'),
        sql<number>`sum(case when m.status = 'active' then 1 else 0 end)`.as('members'),
      ])
      .groupBy('s.id')
      .orderBy('members', 'desc')
      .limit(limit)
      .execute();
    return rows.map((r) => ({
      school: r.name,
      created: new Date(r.created_at * 1000).toISOString().slice(0, 10),
      owners: num(r.owners),
      admins: num(r.admins),
      teachers: num(r.teachers),
      students: num(r.students),
      members: num(r.members),
    }));
  },
});

const PERIOD = { day: '%Y-%m-%d', week: '%Y-W%W', month: '%Y-%m' } as const;

const signups = tool({
  name: 'signups_over_time',
  description:
    'New accounts per day, week or month over the last N days, split into teachers, students and not chosen yet.',
  parameters: {
    type: 'object',
    properties: {
      days: { type: 'integer', description: 'How far back, 1 to 365 (default 30).' },
      by: { type: 'string', enum: ['day', 'week', 'month'], description: 'Bucket size.' },
    },
  },
  args: z.object({
    days: z.coerce.number().int().min(1).max(365).catch(30).default(30),
    by: z.enum(['day', 'week', 'month']).catch('day').default('day'),
  }),
  async run(db, { days, by }) {
    const bucket = sql<string>`strftime(${PERIOD[by]}, created_at, 'unixepoch')`;
    const rows = await db.query
      .selectFrom('users')
      .select([
        bucket.as('period'),
        sql<number>`count(*)`.as('signups'),
        sql<number>`sum(case when account_type = 'teacher' then 1 else 0 end)`.as('teachers'),
        sql<number>`sum(case when account_type = 'student' then 1 else 0 end)`.as('students'),
      ])
      .where('created_at', '>=', nowSec() - days * DAY)
      .groupBy('period')
      .orderBy('period')
      .limit(400)
      .execute();
    return rows.slice(-MAX_ROWS).map((r) => ({
      period: r.period,
      signups: num(r.signups),
      teachers: num(r.teachers),
      students: num(r.students),
      unchosen: num(r.signups) - num(r.teachers) - num(r.students),
    }));
  },
});

const bankStats = tool({
  name: 'question_bank_stats',
  description:
    'Question bank size by collection and subject: live questions, retired ones, and how many are Easy, Medium or Hard.',
  parameters: { type: 'object', properties: {} },
  args: z.object({}),
  async run(db) {
    const rows = await db.query
      .selectFrom('question_bank_neet as q')
      .innerJoin('chapters as ch', 'ch.id', 'q.chapter_id')
      .select([
        'ch.kb_name',
        'ch.subject_name',
        sql<number>`sum(case when q.retired_at is null then 1 else 0 end)`.as('live'),
        sql<number>`sum(case when q.retired_at is null then 0 else 1 end)`.as('retired'),
        sql<number>`sum(case when q.difficulty = 'Easy' then 1 else 0 end)`.as('easy'),
        sql<number>`sum(case when q.difficulty = 'Medium' then 1 else 0 end)`.as('medium'),
        sql<number>`sum(case when q.difficulty = 'Hard' then 1 else 0 end)`.as('hard'),
        sql<number>`count(distinct q.chapter_id)`.as('chapters'),
      ])
      .groupBy(['ch.kb_name', 'ch.subject_name'])
      .orderBy('live', 'desc')
      .limit(MAX_ROWS)
      .execute();
    return rows.map((r) => ({
      collection: r.kb_name ?? '',
      subject: r.subject_name ?? '',
      live: num(r.live),
      retired: num(r.retired),
      easy: num(r.easy),
      medium: num(r.medium),
      hard: num(r.hard),
      chapters: num(r.chapters),
    }));
  },
});

const aiUsage = tool({
  name: 'ai_usage',
  description:
    "Schools' AI use per month by task and model (requests, tokens, cost in US dollars), plus the platform-wide spend per month, for the last N months.",
  parameters: {
    type: 'object',
    properties: {
      months: { type: 'integer', description: 'How many months back, 1 to 12 (default 3).' },
    },
  },
  args: z.object({ months: z.coerce.number().int().min(1).max(12).catch(3).default(3) }),
  async run(db, { months }) {
    const since = nowSec() - months * 31 * DAY;
    const month = sql<string>`strftime('%Y-%m', created_at, 'unixepoch')`;
    const [usage, platform] = await Promise.all([
      db.query
        .selectFrom('ai_usage')
        .select([
          month.as('month'),
          'task',
          'model',
          sql<number>`count(*)`.as('requests'),
          sql<number>`sum(input_tokens)`.as('input'),
          sql<number>`sum(output_tokens)`.as('output'),
          sql<number>`sum(cost_micros)`.as('cost'),
        ])
        .where('created_at', '>=', since)
        .groupBy(['month', 'task', 'model'])
        .orderBy('month', 'desc')
        .limit(MAX_ROWS)
        .execute(),
      db.query
        .selectFrom('ai_platform_spend')
        .select(['month', 'spent_micros'])
        .orderBy('month', 'desc')
        .limit(months)
        .execute(),
    ]);
    const dollars = (micros: number) => Math.round(micros / 10_000) / 100;
    return [
      ...usage.map((r) => ({
        month: r.month,
        task: r.task,
        model: r.model,
        requests: num(r.requests),
        inputTokens: num(r.input),
        outputTokens: num(r.output),
        usd: dollars(num(r.cost)),
      })),
      ...platform.map((r) => ({
        month: r.month,
        task: 'platform total (all schools and operator tools)',
        usd: dollars(r.spent_micros),
      })),
    ];
  },
});

const recentErrors = tool({
  name: 'recent_errors',
  description:
    'Server errors (5xx) in the last N hours, grouped by error code and route, most frequent first, with when each last happened.',
  parameters: {
    type: 'object',
    properties: { hours: { type: 'integer', description: 'How far back, 1 to 720 (default 24).' } },
  },
  args: z.object({ hours: z.coerce.number().int().min(1).max(720).catch(24).default(24) }),
  async run(db, { hours }) {
    const rows = await db.query
      .selectFrom('app_errors')
      .select([
        'code',
        'method',
        'route',
        sql<number>`max(status)`.as('status'),
        sql<number>`count(*)`.as('count'),
        sql<number>`max(created_at)`.as('last'),
      ])
      .where('created_at', '>=', nowSec() - hours * 3600)
      .groupBy(['code', 'method', 'route'])
      .orderBy('count', 'desc')
      .limit(MAX_ROWS)
      .execute();
    return rows.map((r) => ({
      code: r.code,
      route: `${r.method} ${r.route}`,
      status: num(r.status),
      count: num(r.count),
      lastAt: new Date(num(r.last) * 1000).toISOString(),
    }));
  },
});

/** Each tool checks its own arguments (method parameters are bivariant). */
const TOOLS: DbTool<z.ZodType>[] = [schoolCounts, signups, bankStats, aiUsage, recentErrors];

export const DB_TOOL_SPECS: ToolSpec[] = TOOLS.map((t) => ({
  name: t.name,
  description: t.description,
  parameters: t.parameters,
}));

/** Runs one tool by name with the model's arguments (bad ones fall back to defaults). */
export async function runDbTool(
  db: TenantDb,
  name: string,
  raw: Record<string, unknown>,
): Promise<{
  tool: DbAssistantTool;
  args: Record<string, unknown>;
  rows: Record<string, unknown>[];
} | null> {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) return null;
  const parsed = t.args.safeParse(raw);
  const args = (parsed.success ? parsed.data : t.args.parse({})) as Record<string, unknown>;
  const rows = await t.run(db, args);
  return { tool: t.name, args, rows: rows.slice(0, MAX_ROWS) };
}
