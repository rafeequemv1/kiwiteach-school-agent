import type { SchoolStudentsTable, TenantDb } from '@kiwiteach/db';
import type { RosterStudent, SchoolClass } from '@kiwiteach/shared';
import type { Selectable } from 'kysely';
import { ApiError } from '../errors';

/** Classes and the roster: shared reads for the students, codes and reports routes. */

export const STUDENT_COLUMNS = [
  's.id',
  's.name',
  's.roll_number',
  's.email',
  's.phone',
  's.class_id',
  's.user_id',
] as const;

type StudentRow = Pick<
  Selectable<SchoolStudentsTable>,
  'id' | 'name' | 'roll_number' | 'email' | 'phone' | 'class_id' | 'user_id'
>;

export function toRosterStudent(r: StudentRow): RosterStudent {
  return {
    id: r.id,
    name: r.name,
    rollNumber: r.roll_number,
    email: r.email,
    phone: r.phone,
    classId: r.class_id,
    joined: r.user_id !== null,
  };
}

/** The school's classes with how many students each has, and how many joined. */
export function classesQuery(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('school_classes as k')
    .leftJoin('school_students as s', (j) =>
      j.onRef('s.class_id', '=', 'k.id').on('s.school_id', '=', schoolId),
    )
    .select((eb) => [
      'k.id',
      'k.name',
      'k.join_code',
      eb.fn.count<number>('s.id').as('students'),
      eb.fn.count<number>('s.user_id').as('joined'),
    ])
    .where('k.school_id', '=', schoolId)
    .groupBy('k.id')
    .orderBy('k.name');
}

export function toClass(r: {
  id: string;
  name: string;
  join_code: string;
  students: number | string | bigint;
  joined: number | string | bigint;
}): SchoolClass {
  return {
    id: r.id,
    name: r.name,
    joinCode: r.join_code,
    studentCount: Number(r.students),
    joinedCount: Number(r.joined),
  };
}

export async function loadClass(db: TenantDb, schoolId: string, classId: string) {
  const row = await classesQuery(db, schoolId).where('k.id', '=', classId).executeTakeFirst();
  if (!row) throw new ApiError(404, 'class_not_found', 'Class not found.');
  return toClass(row);
}

export async function loadStudent(db: TenantDb, schoolId: string, studentId: string) {
  const row = await db.query
    .selectFrom('school_students as s')
    .select(STUDENT_COLUMNS)
    .where('s.school_id', '=', schoolId)
    .where('s.id', '=', studentId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'student_not_found', 'Student not found.');
  return row;
}

/** Refuses a class id that is not this school's. */
export async function checkClass(
  db: TenantDb,
  schoolId: string,
  classId: string | null | undefined,
) {
  if (!classId) return;
  const found = await db.query
    .selectFrom('school_classes')
    .select('id')
    .where('school_id', '=', schoolId)
    .where('id', '=', classId)
    .executeTakeFirst();
  if (!found) throw new ApiError(404, 'class_not_found', 'Class not found.');
}
