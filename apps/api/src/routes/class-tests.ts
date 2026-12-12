import {
  CreateTestBody,
  MoveTestsBody,
  routes,
  SchoolParams,
  TestParams,
  UpdateTestBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { chunk, inChunks } from '../lib/chunks';
import {
  bank,
  creatorNames,
  insertTestQuestions,
  loadTest,
  TEST_COLUMNS,
  testClasses,
  testSummary,
} from '../lib/class-test';
import { checkClasses, checkFolder, checkQuestions, setClassRows } from '../lib/class-test-checks';
import { candidates, choose, poolSize } from '../lib/class-test-pick';
import { daysAgo, recordUsage } from '../lib/question-usage';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Class tests: a school's teachers build a paper from chosen chapters and
 * hand-picked questions, file it in a folder, set its status, date and
 * classes, and duplicate it. Every school member with 'tests.write' sees the
 * school's tests. Editing the questions is in class-test-questions.ts.
 */

const now = () => Math.floor(Date.now() / 1000);

export const classTestRoutes = new Hono<AppEnv>()
  .get(routes.classTests.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const tests = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const rows = await db.query
        .selectFrom('class_tests as t')
        .select((eb) => [
          ...TEST_COLUMNS.map((col) => `t.${col}` as const),
          eb
            .selectFrom('class_test_questions as q')
            .select((sub) => sub.fn.countAll<number>().as('n'))
            .whereRef('q.test_id', '=', 't.id')
            .where('q.school_id', '=', schoolId)
            .as('questionCount'),
        ])
        .where('t.school_id', '=', schoolId)
        .orderBy('t.updated_at', 'desc')
        .limit(500)
        .execute();
      const [names, classes] = await Promise.all([
        creatorNames(
          db,
          schoolId,
          rows.map((r) => r.created_by),
        ),
        testClasses(
          db,
          schoolId,
          rows.map((r) => r.id),
        ),
      ]);
      return rows.map((r) => testSummary(r, Number(r.questionCount ?? 0), names, classes));
    });
    return c.json(routes.classTests.response.parse({ tests }));
  })

  .post(
    routes.createTest.path,
    validate('param', SchoolParams),
    validate('json', CreateTestBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const chapterIds = body.chapters.map((ch) => ch.chapterId);
      if (new Set(chapterIds).size !== chapterIds.length) {
        throw new ApiError(400, 'invalid_input', 'Each chapter can be picked once.', {
          details: { chapters: ['Each chapter can be picked once.'] },
        });
      }
      const userId = c.var.user.id;
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const chapters =
          chapterIds.length === 0
            ? []
            : await bank(db, schoolId)
                .select(['c.id', 'c.name'])
                .where('c.id', 'in', chapterIds)
                .execute();
        const names = new Map(chapters.map((ch) => [ch.id, ch.name]));
        if (names.size !== chapterIds.length) {
          throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
        }
        const manual = [...new Set(body.questionIds)];
        const [classIds] = await Promise.all([
          checkClasses(db, schoolId, body.classIds ?? []),
          checkFolder(db, schoolId, body.folderId ?? null),
          checkQuestions(db, schoolId, manual),
        ]);
        const pools = await Promise.all(
          body.chapters.map((pick) =>
            candidates(db, schoolId, {
              chapterId: pick.chapterId,
              difficulty: pick.difficulty,
              topics: pick.topics,
              // A test for one class follows that class's syllabus exclusions too.
              classId: body.classId ?? (classIds.length === 1 ? classIds[0] : undefined),
              avoidSince: body.avoidUsedDays ? daysAgo(body.avoidUsedDays) : undefined,
              limit: poolSize(pick.count),
            }),
          ),
        );
        const picked = [...manual];
        const taken = new Set(manual);
        const shortfalls: { chapterName: string; wanted: number; found: number }[] = [];
        body.chapters.forEach((pick, i) => {
          const pool = (pools[i] ?? []).filter((q) => !taken.has(q.id));
          const ids = choose(pool, pick);
          if (ids.length < pick.count) {
            shortfalls.push({
              chapterName: names.get(pick.chapterId) ?? '',
              wanted: pick.count,
              found: ids.length,
            });
          }
          for (const id of ids) taken.add(id);
          picked.push(...ids);
        });
        if (picked.length === 0) {
          throw new ApiError(409, 'no_questions', 'No questions match those choices.');
        }
        const testId = crypto.randomUUID();
        const scheduledOn = body.scheduledOn ?? null;
        await db.batch([
          db.query.insertInto('class_tests').values({
            id: testId,
            school_id: schoolId,
            created_by: userId,
            name: body.name,
            folder_id: body.folderId ?? null,
            status: body.status ?? (scheduledOn ? 'scheduled' : 'ready'),
            scheduled_on: scheduledOn,
          }),
          ...insertTestQuestions(db, schoolId, testId, picked),
          ...recordUsage(db, schoolId, 'class_test', testId, picked),
          ...setClassRows(db, schoolId, testId, classIds).slice(1),
        ]);
        return { test: await loadTest(db, schoolId, testId), shortfalls };
      });
      return c.json(routes.createTest.response.parse(result), 201);
    },
  )

  .get(routes.classTest.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    const test = await inSchool(c, schoolId, 'tests.write', (db) => loadTest(db, schoolId, testId));
    return c.json(routes.classTest.response.parse({ test, shortfalls: [] }));
  })

  .patch(
    routes.renameTest.path,
    validate('param', TestParams),
    validate('json', UpdateTestBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { name, status, scheduledOn, folderId, classIds } = c.req.valid('json');
      const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const found = await db.query
          .selectFrom('class_tests')
          .select('id')
          .where('school_id', '=', schoolId)
          .where('id', '=', testId)
          .executeTakeFirst();
        if (!found) throw new ApiError(404, 'test_not_found', 'Test not found.');
        if (folderId !== undefined) await checkFolder(db, schoolId, folderId);
        const classes = classIds && (await checkClasses(db, schoolId, classIds));
        await db.batch([
          db.query
            .updateTable('class_tests')
            .set({
              updated_at: now(),
              ...(name !== undefined && { name }),
              ...(status !== undefined && { status }),
              ...(scheduledOn !== undefined && { scheduled_on: scheduledOn }),
              ...(folderId !== undefined && { folder_id: folderId }),
            })
            .where('school_id', '=', schoolId)
            .where('id', '=', testId),
          ...(classes ? setClassRows(db, schoolId, testId, classes) : []),
        ]);
        return loadTest(db, schoolId, testId);
      });
      return c.json(routes.renameTest.response.parse({ test, shortfalls: [] }));
    },
  )

  .post(routes.duplicateTest.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    const userId = c.var.user.id;
    const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const from = await loadTest(db, schoolId, testId);
      const copyId = crypto.randomUUID();
      const suffix = ' (copy)';
      await db.batch([
        db.query.insertInto('class_tests').values({
          id: copyId,
          school_id: schoolId,
          created_by: userId,
          name: from.name.slice(0, 200 - suffix.length) + suffix,
          folder_id: from.folderId,
          status: 'draft',
          scheduled_on: null,
        }),
        ...insertTestQuestions(
          db,
          schoolId,
          copyId,
          from.questions.map((q) => q.id),
        ),
        ...recordUsage(
          db,
          schoolId,
          'class_test',
          copyId,
          from.questions.map((q) => q.id),
        ),
        ...setClassRows(db, schoolId, copyId, from.classIds).slice(1),
      ]);
      return loadTest(db, schoolId, copyId);
    });
    return c.json(routes.duplicateTest.response.parse({ test, shortfalls: [] }), 201);
  })

  .post(
    routes.moveTests.path,
    validate('param', SchoolParams),
    validate('json', MoveTestsBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { testIds, folderId } = c.req.valid('json');
      const ids = [...new Set(testIds)];
      await inSchool(c, schoolId, 'tests.write', async (db) => {
        await checkFolder(db, schoolId, folderId);
        const found = await inChunks(ids, (part) =>
          db.query
            .selectFrom('class_tests')
            .select('id')
            .where('school_id', '=', schoolId)
            .where('id', 'in', part)
            .execute(),
        );
        if (found.length !== ids.length)
          throw new ApiError(404, 'test_not_found', 'Test not found.');
        await db.batch(
          chunk(ids).map((part) =>
            db.query
              .updateTable('class_tests')
              .set({ folder_id: folderId })
              .where('school_id', '=', schoolId)
              .where('id', 'in', part),
          ),
        );
      });
      return c.json({ ok: true as const });
    },
  )

  .delete(routes.deleteTest.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    await inSchool(c, schoolId, 'tests.write', async (db) => {
      const done = await db.query
        .deleteFrom('class_tests')
        .where('school_id', '=', schoolId)
        .where('id', '=', testId)
        .executeTakeFirst();
      if (Number(done.numDeletedRows) === 0) {
        throw new ApiError(404, 'test_not_found', 'Test not found.');
      }
    });
    return c.json({ ok: true as const });
  });
