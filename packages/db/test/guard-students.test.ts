import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/**
 * Classes and the roster belong to a school. A class can be read by its code;
 * a student reads their own roster entry, and through it the exams set for
 * their class.
 */
let s: Seed;
const classId = crypto.randomUUID();
const rosterId = crypto.randomUUID();
const examId = crypto.randomUUID();
const JOIN = 'J7Q2M9X4TP';

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      `insert into school_classes (id, school_id, name, join_code) values (?, ?, '12 A', ?)`,
    ).bind(classId, s.schoolA, JOIN),
    env.DB.prepare(
      `insert into school_students (id, school_id, class_id, name, user_id) values (?, ?, ?, 'Asha', ?)`,
    ).bind(rosterId, s.schoolA, classId, s.users.bStudent),
    env.DB.prepare(
      `insert into online_exams (id, school_id, created_by, name, school_name, code, opens_at,
         closes_at, duration_minutes, marks_correct, marks_wrong, shuffle, results, question_count)
       values (?, ?, ?, 'Set for 12 A', 'Alpha School', 'EXAMCODE22', 0, 9999999999, 60, 4, 1, 0,
         'on_submit', 5)`,
    ).bind(examId, s.schoolA, s.users.aTeacher),
    env.DB.prepare(`insert into exam_classes (exam_id, class_id, school_id) values (?, ?, ?)`).bind(
      examId,
      classId,
      s.schoolA,
    ),
  ]);
});

const asUser = (userId: string) => createDb(env.DB, { userId }).query;
const inSchool = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId }).query;

describe('tenant guard: classes and roster', () => {
  it("keeps a school's roster from other schools", async () => {
    const rows = await inSchool(s.users.aTeacher, s.schoolA)
      .selectFrom('school_students')
      .select('name')
      .where('school_id', '=', s.schoolA)
      .execute();
    expect(rows.map((r) => r.name)).toEqual(['Asha']);
    expect(() =>
      inSchool(s.users.bTeacher, s.schoolB)
        .selectFrom('school_students')
        .select('name')
        .where('school_id', '=', s.schoolA)
        .compile(),
    ).toThrow(/not limited/);
  });

  it('lets anyone read a class by its full code, but not list classes', async () => {
    const row = await asUser(s.users.bOwner)
      .selectFrom('school_classes')
      .select(['id', 'school_id'])
      .where('join_code', '=', JOIN)
      .executeTakeFirst();
    expect(row?.id).toBe(classId);
    expect(() =>
      asUser(s.users.bOwner).selectFrom('school_classes').select('id').compile(),
    ).toThrow(/not limited/);
  });

  it('lets a student find exams set for their class, through their own roster entry', async () => {
    const exams = await asUser(s.users.bStudent)
      .selectFrom('school_students as r')
      .innerJoin('exam_classes as c', 'c.class_id', 'r.class_id')
      .innerJoin('online_exams as e', 'e.id', 'c.exam_id')
      .select('e.name')
      .where('r.user_id', '=', s.users.bStudent)
      .execute();
    expect(exams.map((e) => e.name)).toEqual(['Set for 12 A']);
    // Someone else's roster entries give nothing away.
    const none = await asUser(s.users.aStudent)
      .selectFrom('school_students as r')
      .innerJoin('exam_classes as c', 'c.class_id', 'r.class_id')
      .select('c.exam_id')
      .where('r.user_id', '=', s.users.aStudent)
      .execute();
    expect(none).toEqual([]);
  });

  it('refuses roster writes without the school', () => {
    expect(() =>
      asUser(s.users.bStudent)
        .insertInto('school_students')
        .values({
          id: crypto.randomUUID(),
          school_id: s.schoolA,
          name: 'X',
          user_id: s.users.bStudent,
        })
        .compile(),
    ).toThrow(/not limited/);
    expect(() =>
      asUser(s.users.bStudent)
        .updateTable('school_students')
        .set({ name: 'Y' })
        .where('user_id', '=', s.users.bStudent)
        .compile(),
    ).toThrow(/not limited/);
  });
});
