import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/**
 * Online exams belong to a school; a student reads one only by its code or
 * through their own attempt, and writes only their own attempt.
 */
let s: Seed;
const examId = crypto.randomUUID();
const CODE = 'K7Q2M9X4TP';

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.prepare(
    `insert into online_exams (id, school_id, created_by, name, school_name, code, opens_at,
       closes_at, duration_minutes, marks_correct, marks_wrong, shuffle, results, question_count)
     values (?, ?, ?, 'Weekly test', 'Alpha School', ?, 0, 9999999999, 60, 4, 1, 0, 'on_submit', 10)`,
  )
    .bind(examId, s.schoolA, s.users.aTeacher, CODE)
    .run();
});

const asUser = (userId: string) => createDb(env.DB, { userId }).query;
const inSchool = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId }).query;
const attempt = (userId: string, schoolId: string) => ({
  exam_id: examId,
  user_id: userId,
  school_id: schoolId,
  student_name: 'Student',
  status: 'in_progress' as const,
  started_at: 1,
  deadline: 2,
});

describe('tenant guard: online exams', () => {
  it('lets anyone signed in read an exam by its full code, and nothing else', async () => {
    const row = await asUser(s.users.bStudent)
      .selectFrom('online_exams')
      .select(['id', 'name'])
      .where('code', '=', CODE)
      .executeTakeFirst();
    expect(row?.id).toBe(examId);
    // Short values, other columns and writes do not count as knowing the code.
    for (const build of [
      () =>
        asUser(s.users.bStudent).selectFrom('online_exams').select('id').where('code', '=', 'K7'),
      () =>
        asUser(s.users.bStudent).selectFrom('online_exams').select('id').where('id', '=', examId),
      () => asUser(s.users.bStudent).selectFrom('online_exams').select('id'),
      () =>
        asUser(s.users.bStudent)
          .updateTable('online_exams')
          .set({ name: 'x' })
          .where('code', '=', CODE),
      () => asUser(s.users.bStudent).deleteFrom('online_exams').where('code', '=', CODE),
    ]) {
      expect(() => build().compile()).toThrow(/not limited|read-only/);
    }
  });

  it("keeps a school's exams from other schools' staff", () => {
    expect(() =>
      inSchool(s.users.bTeacher, s.schoolB)
        .selectFrom('online_exams')
        .select('id')
        .where('school_id', '=', s.schoolA)
        .compile(),
    ).toThrow(/not limited/);
  });

  it('lets a student write only their own attempt', async () => {
    await asUser(s.users.bStudent)
      .insertInto('exam_attempts')
      .values(attempt(s.users.bStudent, s.schoolA))
      .execute();
    expect(() =>
      asUser(s.users.bStudent)
        .insertInto('exam_attempts')
        .values(attempt(s.users.aStudent, s.schoolA))
        .compile(),
    ).toThrow(/not limited/);
    expect(() =>
      asUser(s.users.bStudent)
        .updateTable('exam_attempts')
        .set({ status: 'submitted' })
        .where('exam_id', '=', examId)
        .compile(),
    ).toThrow(/not limited/);
    expect(() =>
      inSchool(s.users.aTeacher, s.schoolA)
        .updateTable('exam_attempts')
        .set({ score: 99 })
        .where('exam_id', '=', examId)
        .compile(),
    ).toThrow(/not limited/);
  });

  it("lets the school's staff read attempts through their exams, and the student their own", async () => {
    const staff = await inSchool(s.users.aTeacher, s.schoolA)
      .selectFrom('online_exams as e')
      .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
      .select(['a.user_id'])
      .where('e.school_id', '=', s.schoolA)
      .execute();
    expect(staff.map((r) => r.user_id)).toEqual([s.users.bStudent]);
    const mine = await asUser(s.users.bStudent)
      .selectFrom('exam_attempts as a')
      .innerJoin('online_exams as e', 'e.id', 'a.exam_id')
      .select(['e.name'])
      .where('a.user_id', '=', s.users.bStudent)
      .execute();
    expect(mine.map((r) => r.name)).toEqual(['Weekly test']);
    expect(() =>
      inSchool(s.users.bTeacher, s.schoolB)
        .selectFrom('exam_attempts')
        .select('user_id')
        .where('exam_id', '=', examId)
        .compile(),
    ).toThrow(/not limited/);
  });
});
