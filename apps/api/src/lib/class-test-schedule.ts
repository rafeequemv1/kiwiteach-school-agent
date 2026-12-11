import type { TenantDb } from '@kiwiteach/db';
import { ApiError } from '../errors';
import { checkClasses, setClassRows } from './class-test-checks';

/** A class test's id and name, or 404 when it is not this school's. */
export async function findTest(db: TenantDb, schoolId: string, testId: string) {
  const test = await db.query
    .selectFrom('class_tests')
    .select(['id', 'name', 'scheduled_on'])
    .where('school_id', '=', schoolId)
    .where('id', '=', testId)
    .executeTakeFirst();
  if (!test) throw new ApiError(404, 'test_not_found', 'Test not found.');
  return test;
}

/**
 * Puts a class test on the calendar: the day it is written, status
 * "scheduled", and optionally the classes it is for (class-test workflow,
 * migration 0020). Used by the AI chat's schedule_class_test tool; the test
 * routes set the same fields through PATCH.
 */
export async function scheduleClassTest(
  db: TenantDb,
  schoolId: string,
  testId: string,
  scheduledOn: string,
  classIds?: readonly string[],
) {
  const test = await findTest(db, schoolId, testId);
  const classes = classIds && (await checkClasses(db, schoolId, classIds));
  await db.batch([
    db.query
      .updateTable('class_tests')
      .set({
        status: 'scheduled',
        scheduled_on: scheduledOn,
        updated_at: Math.floor(Date.now() / 1000),
      })
      .where('school_id', '=', schoolId)
      .where('id', '=', testId),
    ...(classes ? setClassRows(db, schoolId, testId, classes) : []),
  ]);
  return { id: test.id, name: test.name, scheduledOn };
}
