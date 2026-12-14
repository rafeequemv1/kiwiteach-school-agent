import type { TenantDb } from '@kiwiteach/db';
import { BankMapQuery, routes, SchoolParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { buildBankMap, type MapRow } from '../lib/bank-map';
import { fromStoreDifficulty, LIVE_STATUS } from '../lib/bank-store';
import { asPlatform, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The question-bank mind map: a collection's subjects, classes, chapters and
 * topics with question counts and difficulty mix. Teachers (questions.read)
 * get the collections their school may use, every query pinned through
 * school_question_banks; operators and reviewers get every collection.
 */

const STAFF = ['operator', 'reviewer'] as const;
const notFound = () => new ApiError(404, 'collection_not_found', 'Collection not found.');

type Collections = { id: string; name: string }[];

/** Counted rows of one collection; `schoolId` pins the query to that school's banks. */
async function mapRows(db: TenantDb, kbId: string, schoolId: string | null): Promise<MapRow[]> {
  let q = schoolId
    ? db.query
        .selectFrom('school_question_banks as a')
        .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
        .where('a.school_id', '=', schoolId)
    : db.query.selectFrom('chapters as c');
  q = q.where('c.kb_id', '=', kbId);
  const rows = await q
    .leftJoin('questions as q', (j) =>
      schoolId
        ? j.onRef('q.chapter_id', '=', 'c.id').on('q.status', '=', LIVE_STATUS)
        : j.onRef('q.chapter_id', '=', 'c.id').on('q.status', '!=', 'retired'),
    )
    .select((eb) => [
      'c.id as chapterId',
      'c.name as chapterName',
      'c.chapter_number as chapterNumber',
      'c.subject_name as subjectName',
      'c.class_name as className',
      'q.topic as topic',
      'q.difficulty as difficulty',
      eb.fn.count<number>('q.id').as('n'),
    ])
    .groupBy(['c.id', 'q.topic', 'q.difficulty'])
    .execute();
  return rows.map((r) => ({ ...r, difficulty: fromStoreDifficulty(r.difficulty), n: Number(r.n) }));
}

async function answer(
  db: TenantDb,
  collections: Collections,
  collectionId: string | undefined,
  schoolId: string | null,
) {
  const picked = collectionId ? collections.find((k) => k.id === collectionId) : collections[0];
  if (collectionId && !picked) throw notFound();
  if (!picked) return { collections, tree: null };
  return { collections, tree: buildBankMap(picked, await mapRows(db, picked.id, schoolId)) };
}

export const bankMapRoutes = new Hono<AppEnv>()
  .get(
    routes.bankMap.path,
    validate('param', SchoolParams),
    validate('query', BankMapQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { collectionId } = c.req.valid('query');
      const result = await inSchool(c, schoolId, 'questions.read', async (db) => {
        const collections = await db.query
          .selectFrom('school_question_banks as a')
          .innerJoin('knowledge_bases as k', 'k.id', 'a.kb_id')
          .select(['k.id', 'k.name'])
          .where('a.school_id', '=', schoolId)
          .orderBy('k.name')
          .execute();
        return answer(db, collections, collectionId, schoolId);
      });
      c.header('cache-control', 'private, max-age=60');
      return c.json(routes.bankMap.response.parse(result));
    },
  )

  .get(routes.adminBankMap.path, validate('query', BankMapQuery), async (c) => {
    const { collectionId } = c.req.valid('query');
    const result = await asPlatform(c, STAFF, async (db) => {
      const collections = await db.query
        .selectFrom('knowledge_bases')
        .select(['id', 'name'])
        .orderBy('name')
        .execute();
      return answer(db, collections, collectionId, null);
    });
    return c.json(routes.adminBankMap.response.parse(result));
  });
