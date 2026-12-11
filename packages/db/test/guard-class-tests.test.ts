import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Class tests and question reports belong to one school. */
let s: Seed;
const testId = crypto.randomUUID();

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.prepare(
    `insert into class_tests (id, school_id, created_by, name) values (?, ?, ?, 'Unit test 1')`,
  )
    .bind(testId, s.schoolA, s.users.aTeacher)
    .run();
});

const inSchool = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId }).query;

describe('tenant guard: class tests', () => {
  it("reads only the school's own tests", async () => {
    const a = await inSchool(s.users.aTeacher, s.schoolA)
      .selectFrom('class_tests')
      .select('id')
      .where('school_id', '=', s.schoolA)
      .execute();
    expect(a.map((r) => r.id)).toEqual([testId]);
    expect(() =>
      inSchool(s.users.bTeacher, s.schoolB)
        .selectFrom('class_tests')
        .select('id')
        .where('school_id', '=', s.schoolA)
        .compile(),
    ).toThrow(/not limited/);
    expect(() =>
      inSchool(s.users.bTeacher, s.schoolB).selectFrom('class_tests').select('id').compile(),
    ).toThrow(/not limited/);
  });

  it('refuses writing questions or reports into another school', () => {
    const db = inSchool(s.users.bTeacher, s.schoolB);
    expect(() =>
      db
        .insertInto('class_test_questions')
        .values({ test_id: testId, school_id: s.schoolA, question_id: 'q', position: 0 })
        .compile(),
    ).toThrow();
    expect(() =>
      db
        .insertInto('question_flags')
        .values({
          school_id: s.schoolA,
          question_id: 'q',
          reason: 'out_of_syllabus',
          flagged_by: s.users.bTeacher,
        })
        .compile(),
    ).toThrow();
  });
});
