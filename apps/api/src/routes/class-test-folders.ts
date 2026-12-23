import type { TenantDb } from '@kiwiteach/db';
import {
  BankUsageQuery,
  ChapterTopicsParams,
  CreateFolderBody,
  FolderParams,
  MAX_FOLDER_DEPTH,
  RenameFolderBody,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { currentSyllabusSql, LIVE_STATUS } from '../lib/bank-store';
import { bank } from '../lib/class-test';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * A school's class test folders (the old explorer's folders, per school
 * instead of per teacher), a chapter's topics for topic-level picks, and how
 * much of the bank the school's tests have used (Settings → Database).
 */

const FOLDER_COLUMNS = ['id', 'name', 'parent_id', 'created_at'] as const;
const toFolder = (f: {
  id: string;
  name: string;
  parent_id: string | null;
  created_at: number;
}) => ({
  id: f.id,
  name: f.name,
  parentId: f.parent_id,
  createdAt: f.created_at,
});

async function folderRow(db: TenantDb, schoolId: string, folderId: string) {
  const row = await db.query
    .selectFrom('class_test_folders')
    .select(FOLDER_COLUMNS)
    .where('school_id', '=', schoolId)
    .where('id', '=', folderId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'folder_not_found', 'Folder not found.');
  return row;
}

export const classTestFolderRoutes = new Hono<AppEnv>()
  .get(routes.testFolders.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const folders = await inSchool(c, schoolId, 'tests.write', (db) =>
      db.query
        .selectFrom('class_test_folders')
        .select(FOLDER_COLUMNS)
        .where('school_id', '=', schoolId)
        .orderBy('name')
        .limit(500)
        .execute(),
    );
    return c.json(routes.testFolders.response.parse({ folders: folders.map(toFolder) }));
  })

  .post(
    routes.createTestFolder.path,
    validate('param', SchoolParams),
    validate('json', CreateFolderBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { name, parentId } = c.req.valid('json');
      const userId = c.var.user.id;
      const folder = await inSchool(c, schoolId, 'tests.write', async (db) => {
        if (parentId) {
          const all = await db.query
            .selectFrom('class_test_folders')
            .select(['id', 'parent_id'])
            .where('school_id', '=', schoolId)
            .execute();
          const parents = new Map(all.map((f) => [f.id, f.parent_id]));
          if (!parents.has(parentId)) {
            throw new ApiError(404, 'folder_not_found', 'Folder not found.');
          }
          let depth = 1;
          for (let at: string | null | undefined = parentId; at; at = parents.get(at)) depth++;
          if (depth > MAX_FOLDER_DEPTH) {
            throw new ApiError(409, 'folder_too_deep', 'Folders nest at most three deep.');
          }
        }
        const id = crypto.randomUUID();
        await db.query
          .insertInto('class_test_folders')
          .values({ id, school_id: schoolId, parent_id: parentId, name, created_by: userId })
          .execute();
        return folderRow(db, schoolId, id);
      });
      return c.json(routes.createTestFolder.response.parse({ folder: toFolder(folder) }), 201);
    },
  )

  .patch(
    routes.renameTestFolder.path,
    validate('param', FolderParams),
    validate('json', RenameFolderBody),
    async (c) => {
      const { schoolId, folderId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      const folder = await inSchool(c, schoolId, 'tests.write', async (db) => {
        await folderRow(db, schoolId, folderId);
        await db.query
          .updateTable('class_test_folders')
          .set({ name })
          .where('school_id', '=', schoolId)
          .where('id', '=', folderId)
          .execute();
        return folderRow(db, schoolId, folderId);
      });
      return c.json(routes.renameTestFolder.response.parse({ folder: toFolder(folder) }));
    },
  )

  .delete(routes.deleteTestFolder.path, validate('param', FolderParams), async (c) => {
    const { schoolId, folderId } = c.req.valid('param');
    await inSchool(c, schoolId, 'tests.write', async (db) => {
      // Folders inside go too; their tests move back to the top (foreign keys).
      const done = await db.query
        .deleteFrom('class_test_folders')
        .where('school_id', '=', schoolId)
        .where('id', '=', folderId)
        .executeTakeFirst();
      if (Number(done.numDeletedRows) === 0) {
        throw new ApiError(404, 'folder_not_found', 'Folder not found.');
      }
    });
    return c.json({ ok: true as const });
  })

  .get(routes.chapterTopics.path, validate('param', ChapterTopicsParams), async (c) => {
    const { schoolId, chapterId } = c.req.valid('param');
    const rows = await inSchool(c, schoolId, 'tests.write', (db) =>
      bank(db, schoolId)
        .innerJoin('questions as q', 'q.chapter_id', 'c.id')
        .where('c.id', '=', chapterId)
        .where('q.status', '=', LIVE_STATUS)
        .where(currentSyllabusSql)
        .where('q.topic', 'is not', null)
        .where('q.topic', '!=', '')
        .select((eb) => [
          'q.topic',
          eb.fn.countAll<number>().as('count'),
          eb.fn
            .sum<number>(
              eb
                .case()
                .when(
                  eb.exists(
                    eb
                      .selectFrom('class_test_questions as u')
                      .select('u.question_id')
                      .where('u.school_id', '=', schoolId)
                      .whereRef('u.question_id', '=', 'q.id'),
                  ),
                )
                .then(0)
                .else(1)
                .end(),
            )
            .as('unused'),
        ])
        .groupBy('q.topic')
        .orderBy('q.topic')
        .limit(300)
        .execute(),
    );
    const topics = rows.map((r) => ({
      topic: r.topic ?? '',
      count: Number(r.count),
      unused: Number(r.unused ?? 0),
    }));
    return c.json(routes.chapterTopics.response.parse({ topics }));
  })

  .get(
    routes.bankUsage.path,
    validate('param', SchoolParams),
    validate('query', BankUsageQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { classId } = c.req.valid('query');
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const questions = () =>
          bank(db, schoolId)
            .innerJoin('questions as q', 'q.chapter_id', 'c.id')
            .where('q.status', '=', LIVE_STATUS)
            .where('q.id', 'not in', (eb) =>
              eb
                .selectFrom('question_flags as f')
                .select('f.question_id')
                .where('f.school_id', '=', schoolId),
            );
        let usedQuery = questions()
          .innerJoin('class_test_questions as t', 't.question_id', 'q.id')
          .where('t.school_id', '=', schoolId);
        if (classId) {
          usedQuery = usedQuery.where('t.test_id', 'in', (eb) =>
            eb
              .selectFrom('class_test_classes as k')
              .select('k.test_id')
              .where('k.school_id', '=', schoolId)
              .where('k.class_id', '=', classId),
          );
        }
        const [collections, available, used] = await Promise.all([
          db.query
            .selectFrom('school_question_banks as a')
            .innerJoin('knowledge_bases as k', 'k.id', 'a.kb_id')
            .select(['k.id', 'k.name'])
            .where('a.school_id', '=', schoolId)
            .orderBy('k.name')
            .execute(),
          questions()
            .select((eb) => [
              'c.id',
              'c.kb_id',
              'c.name',
              'c.class_name',
              'c.subject_name',
              eb.fn.count<number>('q.id').as('n'),
            ])
            .groupBy('c.id')
            .orderBy('c.class_name')
            .orderBy('c.subject_name')
            .orderBy('c.chapter_number')
            .orderBy('c.name')
            .execute(),
          usedQuery
            .select((eb) => ['c.id', eb.fn.count<number>('q.id').distinct().as('n')])
            .groupBy('c.id')
            .execute(),
        ]);
        const usedBy = new Map(used.map((u) => [u.id, Number(u.n)]));
        const chapters = available.map((ch) => {
          const n = Number(ch.n);
          const u = Math.min(n, usedBy.get(ch.id) ?? 0);
          return {
            id: ch.id,
            collectionId: ch.kb_id,
            name: ch.name,
            className: ch.class_name,
            subjectName: ch.subject_name,
            available: n,
            used: u,
            remaining: n - u,
          };
        });
        return {
          collections: collections.map((k) => {
            const mine = chapters.filter((ch) => ch.collectionId === k.id);
            const total = (key: 'available' | 'used') => mine.reduce((s, ch) => s + ch[key], 0);
            return {
              id: k.id,
              name: k.name,
              available: total('available'),
              used: total('used'),
              remaining: total('available') - total('used'),
            };
          }),
          chapters,
        };
      });
      return c.json(routes.bankUsage.response.parse(result));
    },
  );
