import { RULES, TABLE_COLUMNS } from '@kiwiteach/db';
import { DbAssistantBody, LAB_QUESTIONS_PAGE, LabQuestionsQuery, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { askDbAssistant } from '../labs/db-assistant';
import { DB_TOOL_SPECS } from '../labs/db-tools';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Admin labs for operators: a chapter's questions for the LaTeX check (the
 * browser renders and checks them with the app's own renderer), the DB
 * assistant, and the database map, read from packages/db so it never drifts.
 */

const OPERATOR = ['operator'] as const;
const PageCursor = z.tuple([z.string(), z.string()]);

type Access = 'school' | 'user' | 'shared' | 'platform' | 'unreachable';

function accessOf(name: string): { access: Access; operatorReads: boolean } {
  const rule = RULES[name];
  if (!rule) return { access: 'unreachable', operatorReads: false };
  const operatorReads = rule.public === true || (rule.platformRead ?? []).includes('operator');
  if (rule.school) return { access: 'school', operatorReads };
  if (rule.user) return { access: 'user', operatorReads };
  if (rule.public || rule.via || rule.visibleWhen || rule.counter) {
    return { access: 'shared', operatorReads };
  }
  return { access: 'platform', operatorReads };
}

export const adminLabRoutes = new Hono<AppEnv>()
  .get(routes.labQuestions.path, validate('query', LabQuestionsQuery), async (c) => {
    const { chapterId, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, PageCursor);
    const { rows, total } = await asPlatform(c, OPERATOR, async (db) => {
      const live = db.query
        .selectFrom('question_bank_neet as q')
        .where('q.chapter_id', '=', chapterId)
        .where('q.retired_at', 'is', null);
      let page = live
        .select(QUESTION_COLUMNS)
        .orderBy('q.created_at')
        .orderBy('q.id')
        .limit(LAB_QUESTIONS_PAGE + 1);
      if (after) {
        page = page.where(sql<boolean>`(q.created_at, q.id) > (${after[0]}, ${after[1]})`);
      }
      const [rows, counted] = await Promise.all([
        page.execute(),
        live.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      return { rows, total: Number(counted.n) };
    });
    const shown = rows.slice(0, LAB_QUESTIONS_PAGE);
    const last = shown.at(-1);
    const nextCursor =
      rows.length > LAB_QUESTIONS_PAGE && last ? encodeCursor([last.created_at, last.id]) : null;
    return c.json(
      routes.labQuestions.response.parse({
        questions: shown.map(toBankQuestion),
        total,
        nextCursor,
      }),
    );
  })

  .get(routes.dbAssistantInfo.path, async (c) => {
    await asPlatform(c, OPERATOR, async () => null);
    const tools = DB_TOOL_SPECS.map((t) => ({ name: t.name, description: t.description }));
    return c.json(routes.dbAssistantInfo.response.parse({ tools }));
  })

  .post(routes.dbAssistantAsk.path, validate('json', DbAssistantBody), async (c) => {
    const { question, history } = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, (db) => askDbAssistant(c, db, question, history));
    return c.json(routes.dbAssistantAsk.response.parse(result));
  })

  .get(routes.dbMap.path, async (c) => {
    await asPlatform(c, OPERATOR, async () => null);
    const tables = Object.entries(TABLE_COLUMNS)
      .map(([name, columns]) => ({ name, columns: [...columns], ...accessOf(name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return c.json(routes.dbMap.response.parse({ tables }));
  });
