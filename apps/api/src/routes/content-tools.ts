import {
  ImportBody,
  ImportCheckBody,
  IndexBody,
  KbQuery,
  optionsKey,
  RestoreBody,
  RetireBody,
  RetiredQuery,
  routes,
  stemHash,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { LIVE_STATUS, metaSql } from '../lib/bank-store';
import { chunk, inChunks } from '../lib/chunks';
import { existingHashes, importRows } from '../lib/content-import';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Content tools for KiwiTeach operators (decision 0016): bulk import, retire
 * and restore, the retired list and the duplicate finder.
 */

const OPERATOR = ['operator'] as const;
const RetiredCursor = z.tuple([z.number().int(), z.string().max(64)]);
/** Stem hashes computed per request by the duplicate finder's "index" step. */
const INDEX_BATCH = 200;
const MAX_GROUPS = 50;

export const contentToolRoutes = new Hono<AppEnv>()
  .post(routes.contentImportCheck.path, validate('json', ImportCheckBody), async (c) => {
    const { kbId, hashes } = c.req.valid('json');
    const existing = await asPlatform(c, OPERATOR, (db) => existingHashes(db, kbId, hashes));
    return c.json(routes.contentImportCheck.response.parse({ existing: [...existing] }));
  })

  .post(routes.contentImport.path, validate('json', ImportBody), async (c) => {
    const { kbId, format, rows } = c.req.valid('json');
    const userId = c.var.user.id;
    const result = await asPlatform(c, OPERATOR, (db) =>
      importRows(db, kbId, rows, userId, format),
    );
    return c.json(routes.contentImport.response.parse(result));
  })

  .post(routes.retireQuestions.path, validate('json', RetireBody), async (c) => {
    const { questionIds, reason, duplicateOf } = c.req.valid('json');
    const userId = c.var.user.id;
    const ids = [...new Set(questionIds)];
    const retired = await asPlatform(c, OPERATOR, async (db) => {
      if (duplicateOf !== undefined) {
        const kept = await db.query
          .selectFrom('questions as q')
          .select('q.id')
          .where('q.id', '=', duplicateOf)
          .where('q.status', '!=', 'retired')
          .executeTakeFirst();
        if (!kept || ids.includes(duplicateOf)) {
          throw new ApiError(400, 'duplicate_target', 'Keep a question that is in use.');
        }
      }
      const now = Math.floor(Date.now() / 1000);
      const statements = [];
      for (const part of chunk(ids, 80)) {
        statements.push(
          db.query
            .updateTable('questions')
            .set({
              status: 'retired',
              retired_at: now,
              retired_by: userId,
              retire_reason: reason,
              duplicate_of: duplicateOf ?? null,
              updated_at: now,
            })
            .where('id', 'in', part)
            .where('status', '!=', 'retired')
            .returning('id'),
          // Reports on a retired question are settled: it is gone from every school's bank.
          db.query.deleteFrom('question_flags').where('question_id', 'in', part),
        );
      }
      const results = await db.batch(statements);
      return results.filter((_, i) => i % 2 === 0).reduce((n, rows) => n + rows.length, 0);
    });
    return c.json(routes.retireQuestions.response.parse({ retired }));
  })

  .post(routes.restoreQuestions.path, validate('json', RestoreBody), async (c) => {
    const ids = [...new Set(c.req.valid('json').questionIds)];
    const restored = await asPlatform(c, OPERATOR, async (db) => {
      const results = await db.batch(
        chunk(ids, 90).map((part) =>
          db.query
            .updateTable('questions')
            .set({
              status: LIVE_STATUS,
              retired_at: null,
              retired_by: null,
              retire_reason: null,
              duplicate_of: null,
              updated_at: Math.floor(Date.now() / 1000),
            })
            .where('id', 'in', part)
            .where('status', '=', 'retired')
            .returning('id'),
        ),
      );
      return results.reduce((n, rows) => n + rows.length, 0);
    });
    return c.json(routes.restoreQuestions.response.parse({ restored }));
  })

  .get(routes.retiredQuestions.path, validate('query', RetiredQuery), async (c) => {
    const { kbId, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, RetiredCursor);
    const { rows, total } = await asPlatform(c, OPERATOR, async (db) => {
      let base = db.query
        .selectFrom('questions as q')
        .leftJoin('chapters as ch', 'ch.id', 'q.chapter_id')
        .where('q.status', '=', 'retired');
      if (kbId) base = base.where('ch.kb_id', '=', kbId);
      let page = base
        .select([
          ...QUESTION_COLUMNS,
          'ch.name as chapter_name',
          'q.retired_at',
          'q.retire_reason',
          'q.duplicate_of',
        ])
        .orderBy('q.retired_at', 'desc')
        .orderBy('q.id', 'desc')
        .limit(limit + 1);
      if (after) {
        page = page.where(sql<boolean>`(q.retired_at, q.id) < (${after[0]}, ${after[1]})`);
      }
      const [rows, count] = await Promise.all([
        page.execute(),
        base.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      return { rows, total: count.n };
    });
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    const nextCursor =
      rows.length > limit && last ? encodeCursor([last.retired_at ?? 0, last.id]) : null;
    const questions = shown.map((r) => ({
      ...toBankQuestion(r),
      chapterName: r.chapter_name,
      retiredAt: r.retired_at ?? 0,
      reason: r.retire_reason,
      duplicateOf: r.duplicate_of,
    }));
    return c.json(routes.retiredQuestions.response.parse({ questions, total, nextCursor }));
  })

  .get(routes.duplicateQuestions.path, validate('query', KbQuery), async (c) => {
    const { kbId } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const inUse = () =>
        db.query
          .selectFrom('questions as q')
          .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
          .where('c.kb_id', '=', kbId)
          .where('q.status', '!=', 'retired');
      const [hashes, unindexed] = await Promise.all([
        inUse()
          .select((eb) => [metaSql('stem_hash').as('stem_hash'), eb.fn.countAll<number>().as('n')])
          .where(metaSql('stem_hash'), 'is not', null)
          .groupBy(metaSql('stem_hash'))
          .having((eb) => eb.fn.countAll(), '>', 1)
          .orderBy('n', 'desc')
          .orderBy(metaSql('stem_hash'))
          .limit(MAX_GROUPS)
          .execute(),
        inUse()
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where(metaSql('stem_hash'), 'is', null)
          .executeTakeFirstOrThrow(),
      ]);
      const wanted = hashes.map((h) => h.stem_hash).filter((h): h is string => h !== null);
      const rows = await inChunks(
        wanted,
        (part) =>
          inUse()
            .leftJoin('question_review_marks as m', 'm.question_id', 'q.id')
            .select([
              ...QUESTION_COLUMNS,
              'c.name as chapter_name',
              metaSql('stem_hash').as('stem_hash'),
              'm.id as mark',
            ])
            .where(metaSql('stem_hash'), 'in', part)
            .orderBy('q.created_at')
            .execute(),
        89,
      );
      const groups = wanted.map((hash) => {
        const members = rows.filter((r) => r.stem_hash === hash);
        const questions = members.map((r) => ({
          ...toBankQuestion(r),
          chapterName: r.chapter_name,
          reviewed: r.mark !== null,
        }));
        const keys = new Set(questions.map((q) => optionsKey(q.options)));
        return { hash, sameOptions: keys.size === 1, questions };
      });
      return { groups, unindexed: unindexed.n };
    });
    return c.json(routes.duplicateQuestions.response.parse(result));
  })

  .post(routes.indexStemHashes.path, validate('json', IndexBody), async (c) => {
    const { kbId } = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const pending = () =>
        db.query
          .selectFrom('questions as q')
          .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
          .where('c.kb_id', '=', kbId)
          .where('q.status', '!=', 'retired')
          .where(metaSql('stem_hash'), 'is', null);
      const rows = await pending().select(['q.id', 'q.stem']).limit(INDEX_BATCH).execute();
      if (rows.length > 0) {
        await db.batch(
          rows.map((r) =>
            db.query
              .updateTable('questions')
              .set({ meta: sql<string>`json_set(meta, '$.stem_hash', ${stemHash(r.stem)})` })
              .where('id', '=', r.id),
          ),
        );
      }
      const left = await pending()
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .executeTakeFirstOrThrow();
      return { indexed: rows.length, remaining: left.n };
    });
    return c.json(routes.indexStemHashes.response.parse(result));
  });
