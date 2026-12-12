import { constraintOf, type SchoolStudentsTable, type TenantDb } from '@kiwiteach/db';
import type { Insertable } from 'kysely';
import { requireStudentSeats } from '../billing/limits';
import { ApiError } from '../errors';
import { newExamCode } from '../exams/exam-info';
import { chunk } from './chunks';
import { checkClass, loadClass } from './roster';

/**
 * Writing classes and the roster: shared by the classes and students routes
 * and the AI chat's create_class and add_students tools.
 */

/** D1 takes 100 bound values per statement; a roster row has 7. */
const ROWS_PER_INSERT = 14;
const now = () => Math.floor(Date.now() / 1000);

export const nameTaken = () =>
  new ApiError(409, 'class_name_taken', 'A class with that name already exists.', {
    details: { name: ['A class with that name already exists.'] },
  });

export const rollTaken = () =>
  new ApiError(409, 'roll_taken', 'Another student already has that roll number.', {
    details: { rollNumber: ['Another student already has that roll number.'] },
  });

/** Runs a write that sets a class name or code; a clash on the name answers 409. */
export async function writeClass(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (err) {
    const c = constraintOf(err);
    if (c?.kind === 'unique' && c.detail.includes('name')) throw nameTaken();
    throw err;
  }
}

/** Runs a roster write; a clash (the roll number) answers 409. */
export async function writeStudent(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (err) {
    if (constraintOf(err)?.kind === 'unique') throw rollTaken();
    throw err;
  }
}

/** Makes a class with a fresh join code. */
export async function createClass(db: TenantDb, schoolId: string, name: string) {
  const id = crypto.randomUUID();
  await writeClass(() =>
    db.query
      .insertInto('school_classes')
      .values({ id, school_id: schoolId, name, join_code: newExamCode() })
      .execute(),
  );
  return loadClass(db, schoolId, id);
}

export interface NewStudent {
  name: string;
  rollNumber?: string | null | undefined;
  email?: string | null | undefined;
  phone?: string | null | undefined;
}

/**
 * Adds students to the roster (and a class, if given). A row whose roll
 * number is already on the roster is skipped, not an error.
 */
export async function importStudents(
  db: TenantDb,
  schoolId: string,
  classId: string | null,
  students: readonly NewStudent[],
) {
  await checkClass(db, schoolId, classId);
  const taken = new Set(
    (
      await db.query
        .selectFrom('school_students')
        .select('roll_number')
        .where('school_id', '=', schoolId)
        .where('roll_number', 'is not', null)
        .execute()
    ).map((r) => r.roll_number),
  );
  const skipped: { row: number; name: string }[] = [];
  const rows: Insertable<SchoolStudentsTable>[] = [];
  for (const [i, s] of students.entries()) {
    const roll = s.rollNumber ?? null;
    if (roll && taken.has(roll)) {
      skipped.push({ row: i + 1, name: s.name });
      continue;
    }
    if (roll) taken.add(roll);
    rows.push({
      id: crypto.randomUUID(),
      school_id: schoolId,
      class_id: classId,
      name: s.name,
      roll_number: roll,
      email: s.email ?? null,
      phone: s.phone ?? null,
    });
  }
  await requireStudentSeats(db, schoolId, rows.length);
  const inserts = Array.from({ length: Math.ceil(rows.length / ROWS_PER_INSERT) }, (_, i) =>
    db.query
      .insertInto('school_students')
      .values(rows.slice(i * ROWS_PER_INSERT, (i + 1) * ROWS_PER_INSERT)),
  );
  if (inserts.length > 0) await writeStudent(() => db.batch(inserts));
  return { added: rows.length, skipped };
}

/** The school's roster students with these ids (404 if any is not). */
export async function rosterStudents(db: TenantDb, schoolId: string, ids: readonly string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const rows = await db.query
    .selectFrom('school_students')
    .select(['id', 'name', 'class_id'])
    .where('school_id', '=', schoolId)
    .where('id', 'in', unique)
    .execute();
  if (rows.length !== unique.length) {
    throw new ApiError(404, 'student_not_found', 'Student not found.');
  }
  return rows;
}

/** Puts roster students in a class (moving them from any other). */
export async function moveStudents(
  db: TenantDb,
  schoolId: string,
  ids: readonly string[],
  classId: string,
) {
  await checkClass(db, schoolId, classId);
  const found = await rosterStudents(db, schoolId, ids);
  if (found.length === 0) return 0;
  await db.batch(
    chunk(found.map((s) => s.id)).map((part) =>
      db.query
        .updateTable('school_students')
        .set({ class_id: classId, updated_at: now() })
        .where('school_id', '=', schoolId)
        .where('id', 'in', part),
    ),
  );
  return found.length;
}
