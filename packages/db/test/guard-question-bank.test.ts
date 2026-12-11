import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, type TenantDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/**
 * The question bank is licensed: school A was granted the licensed collection,
 * school B was not; both may use the catalog collection.
 */
let s: Seed;
const kb = { licensed: crypto.randomUUID(), catalog: crypto.randomUUID() };
const chapter = { licensed: crypto.randomUUID(), catalog: crypto.randomUUID() };
const question = { licensed: crypto.randomUUID(), catalog: crypto.randomUUID() };

beforeAll(async () => {
  s = await seedSchools();
  const now = new Date().toISOString();
  const kbRow = env.DB.prepare(
    `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, ?, ?, ?)`,
  );
  const chapterRow = env.DB.prepare(
    `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, ?, ?, ?, ?, ?)`,
  );
  const questionRow = env.DB.prepare(
    `insert into question_bank_neet (id, chapter_id, question_text, created_at, source, option_image_urls,
       visual_type, sample_key, student_batch, figure_high_density, concept_index, stem_image_urls,
       figure_layout, tags)
     values (?, ?, ?, ?, 'test', '{}', 'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
  );
  await env.DB.batch([
    kbRow.bind(kb.licensed, 'Licensed', now, 0),
    kbRow.bind(kb.catalog, 'Catalog', now, 1),
    chapterRow.bind(chapter.licensed, 's', 'c', kb.licensed, 'Licensed chapter', now),
    chapterRow.bind(chapter.catalog, 's', 'c', kb.catalog, 'Catalog chapter', now),
    questionRow.bind(question.licensed, chapter.licensed, 'Licensed question', now),
    questionRow.bind(question.catalog, chapter.catalog, 'Catalog question', now),
    env.DB.prepare(`insert into question_bank_grants (school_id, kb_id) values (?, ?)`).bind(
      s.schoolA,
      kb.licensed,
    ),
  ]);
});

const inSchool = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId });

function questionsFor(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('school_question_banks as a')
    .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
    .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
    .select('q.id')
    .where('a.school_id', '=', schoolId)
    .execute();
}

describe('tenant guard: question bank', () => {
  it('reads questions only from collections the school may use', async () => {
    const a = await questionsFor(inSchool(s.users.aTeacher, s.schoolA), s.schoolA);
    expect(a.map((r) => r.id)).toEqual(
      expect.arrayContaining([question.licensed, question.catalog]),
    );
    const b = await questionsFor(inSchool(s.users.bTeacher, s.schoolB), s.schoolB);
    const ids = b.map((r) => r.id);
    expect(ids).toContain(question.catalog);
    expect(ids).not.toContain(question.licensed);
  });

  it('refuses questions or chapters read without the school pin', () => {
    const db = inSchool(s.users.aTeacher, s.schoolA).query;
    expect(() => db.selectFrom('question_bank_neet').select('id').compile()).toThrow(/not limited/);
    expect(() =>
      db
        .selectFrom('chapters as c')
        .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
        .select('q.id')
        .where('c.kb_id', '=', kb.licensed)
        .compile(),
    ).toThrow(/not limited/);
  });

  it("refuses another school's pin", () => {
    const db = inSchool(s.users.bTeacher, s.schoolB).query;
    expect(() =>
      db
        .selectFrom('school_question_banks as a')
        .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
        .select('c.id')
        .where('a.school_id', '=', s.schoolA)
        .compile(),
    ).toThrow(/not limited/);
  });

  it('refuses every write, grants included', () => {
    const db = inSchool(s.users.aOwner, s.schoolA).query;
    expect(() =>
      db
        .insertInto('question_bank_grants')
        .values({ school_id: s.schoolA, kb_id: kb.catalog })
        .compile(),
    ).toThrow(/read-only/);
    expect(() =>
      db
        .updateTable('question_bank_neet')
        .set({ difficulty: 'Easy' })
        .where('id', '=', question.licensed)
        .compile(),
    ).toThrow(/read-only/);
    expect(() =>
      db.deleteFrom('question_bank_grants').where('school_id', '=', s.schoolA).compile(),
    ).toThrow(/read-only/);
  });
});
