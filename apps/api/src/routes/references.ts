import {
  RefEditBody,
  RefImportBody,
  RefListQuery,
  RefParams,
  RefPromoteBody,
  routes,
  stemHash,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { reembed } from '../lib/embed-refresh';
import { forgetEmbeddings } from '../lib/embeddings';
import {
  chapterInfo,
  importRefs,
  parseOptions,
  promoteRef,
  REF_COLUMNS,
  readRef,
  toRef,
} from '../lib/references';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { referenceDraftRoutes } from './reference-draft';

/**
 * Reference questions (decision 0023), for KiwiTeach operators only: the
 * source-paper bank, its import, editing and tagging, and promotion into the
 * question bank.
 */

const OPERATOR = ['operator'] as const;
const Cursor = z.tuple([z.number().int(), z.string().max(64)]);
const ok = { ok: true } as const;

export const referenceRoutes = new Hono<AppEnv>()
  .get(routes.refFacets.path, async (c) => {
    const facets = await asPlatform(c, OPERATOR, async (db) => {
      const base = db.query.selectFrom('reference_questions as r');
      const [exams, years, subjects] = await Promise.all([
        base
          .select((eb) => ['r.exam as name', eb.fn.countAll<number>().as('count')])
          .where('r.exam', 'is not', null)
          .groupBy('r.exam')
          .orderBy('r.exam')
          .execute(),
        base
          .select((eb) => ['r.year as year', eb.fn.countAll<number>().as('count')])
          .where('r.year', 'is not', null)
          .groupBy('r.year')
          .orderBy('r.year', 'desc')
          .execute(),
        base
          .select((eb) => ['r.subject_name as name', eb.fn.countAll<number>().as('count')])
          .where('r.subject_name', 'is not', null)
          .groupBy('r.subject_name')
          .orderBy('r.subject_name')
          .execute(),
      ]);
      return { exams, years, subjects };
    });
    return c.json(routes.refFacets.response.parse(facets));
  })

  .get(routes.refList.path, validate('query', RefListQuery), async (c) => {
    const { exam, year, subject, chapterId, search, status, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, Cursor);
    const { rows, total } = await asPlatform(c, OPERATOR, async (db) => {
      let base = db.query.selectFrom('reference_questions as r');
      if (exam) base = base.where('r.exam', '=', exam);
      if (year !== undefined) base = base.where('r.year', '=', year);
      if (subject) base = base.where('r.subject_name', '=', subject);
      if (chapterId) base = base.where('r.chapter_id', '=', chapterId);
      if (status === 'promoted') base = base.where('r.promoted_question_id', 'is not', null);
      if (status === 'not_promoted') base = base.where('r.promoted_question_id', 'is', null);
      if (search) {
        base = base.where('r.question_text', 'like', `%${search.replace(/[%_]/g, '')}%`);
      }
      let page = base
        .select(REF_COLUMNS)
        .orderBy('r.created_at', 'desc')
        .orderBy('r.id')
        .limit(limit + 1);
      if (after) {
        page = page.where(
          sql<boolean>`(r.created_at < ${after[0]} or (r.created_at = ${after[0]} and r.id > ${after[1]}))`,
        );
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
      rows.length > limit && last ? encodeCursor([last.created_at, last.id]) : null;
    return c.json(
      routes.refList.response.parse({ questions: shown.map(toRef), total, nextCursor }),
    );
  })

  .post(routes.refImport.path, validate('json', RefImportBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const result = await asPlatform(c, OPERATOR, (db) => importRefs(db, body, userId));
    return c.json(routes.refImport.response.parse(result));
  })

  .patch(
    routes.refEdit.path,
    validate('param', RefParams),
    validate('json', RefEditBody),
    async (c) => {
      const { refId } = c.req.valid('param');
      const b = c.req.valid('json');
      const question = await asPlatform(c, OPERATOR, async (db) => {
        const was = await readRef(db, refId);
        const options = b.options ?? parseOptions(was.options);
        const correct = b.correctIndex === undefined ? was.correct_index : b.correctIndex;
        if (correct !== null && correct >= options.length) {
          throw new ApiError(400, 'invalid_input', 'The answer must be one of the options.', {
            details: { correctIndex: ['The answer must be one of the options.'] },
          });
        }
        const ch = b.chapterId ? await chapterInfo(db, b.chapterId) : null;
        const text = (v: string | undefined) => (v === undefined ? undefined : v || null);
        await db.query
          .updateTable('reference_questions')
          .set({
            ...(b.questionText !== undefined && {
              question_text: b.questionText,
              stem_hash: stemHash(b.questionText),
            }),
            ...(b.options !== undefined && { options: JSON.stringify(b.options) }),
            correct_index: correct,
            ...(b.explanation !== undefined && { explanation: text(b.explanation) }),
            ...(b.difficulty !== undefined && { difficulty: b.difficulty }),
            ...(b.type !== undefined && { question_type: b.type }),
            ...(b.topic !== undefined && { topic_tag: text(b.topic) }),
            ...(b.exam !== undefined && { exam: text(b.exam) }),
            ...(b.year !== undefined && { year: b.year }),
            ...(b.paperCode !== undefined && { paper_code: text(b.paperCode) }),
            ...(b.subjectName !== undefined && { subject_name: text(b.subjectName) }),
            ...(b.imageUrl !== undefined && { image_url: b.imageUrl }),
            ...(b.chapterId === null && { chapter_id: null, kb_id: null, chapter_name: null }),
            ...(ch && { chapter_id: ch.id, kb_id: ch.kb_id, chapter_name: ch.name }),
            updated_at: Math.floor(Date.now() / 1000),
          })
          .where('id', '=', refId)
          .execute();
        await reembed(c, db, 'reference', [refId]);
        return toRef(await readRef(db, refId));
      });
      return c.json(routes.refEdit.response.parse({ question }));
    },
  )

  .delete(routes.refDelete.path, validate('param', RefParams), async (c) => {
    const { refId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      await readRef(db, refId);
      await db.batch([
        db.query.deleteFrom('reference_questions').where('id', '=', refId),
        forgetEmbeddings(db, 'reference', [refId]),
      ]);
    });
    return c.json(routes.refDelete.response.parse(ok));
  })

  .post(
    routes.refPromote.path,
    validate('param', RefParams),
    validate('json', RefPromoteBody),
    async (c) => {
      const { refId } = c.req.valid('param');
      const { chapterId } = c.req.valid('json');
      const userId = c.var.user.id;
      const questionId = await asPlatform(c, OPERATOR, (db) =>
        promoteRef(db, refId, chapterId, userId),
      );
      return c.json(routes.refPromote.response.parse({ questionId }));
    },
  )

  .route('/', referenceDraftRoutes);
