import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, type TenantDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/**
 * The question store's access rule (decision 0028): a question is licensed
 * content. Anyone may read a past-year question through the paper it appears
 * in; a bank question (KiwiTeach's, AI) only a school entitled to its
 * chapter's collection may read: by a grant (question_bank_grants), its plan
 * (plan_question_banks) or a catalog collection, exactly as the old
 * question_bank_neet. School A was granted the licensed collection, school B
 * was not (until its plan includes the plan collection); both may use the
 * catalog collection.
 */
let s: Seed;
const NEET = 'defae934-b7c9-4f25-9c11-e97047736b3f';
const id = () => crypto.randomUUID();
const kb = { licensed: id(), catalog: id(), plan: id() };
const chapter = { licensed: id(), catalog: id(), plan: id() };
const question = { licensed: id(), catalog: id(), plan: id(), pyq: id() };
const paper = id();

beforeAll(async () => {
  s = await seedSchools();
  const now = new Date().toISOString();
  const kbRow = env.DB.prepare(
    `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, ?, ?, ?)`,
  );
  const chapterRow = env.DB.prepare(
    `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, ?, ?)`,
  );
  const questionRow = env.DB.prepare(
    `insert into questions (id, exam_id, subject, chapter_id, stem, options, answer, source, status)
     values (?, ?, 'physics', ?, ?, '[{"label":"A","text":"1"},{"label":"B","text":"2"}]',
       '{"index":0}', ?, 'verified')`,
  );
  await env.DB.batch([
    kbRow.bind(kb.licensed, 'Licensed', now, 0),
    kbRow.bind(kb.catalog, 'Catalog', now, 1),
    kbRow.bind(kb.plan, 'Plan', now, 0),
    chapterRow.bind(chapter.licensed, kb.licensed, 'Licensed chapter', now),
    chapterRow.bind(chapter.catalog, kb.catalog, 'Catalog chapter', now),
    chapterRow.bind(chapter.plan, kb.plan, 'Plan chapter', now),
    questionRow.bind(question.licensed, NEET, chapter.licensed, 'Licensed question', 'kiwiteach'),
    questionRow.bind(question.catalog, NEET, chapter.catalog, 'Catalog question', 'ai'),
    questionRow.bind(question.plan, NEET, chapter.plan, 'Plan question', 'kiwiteach'),
    // A past-year question in a published paper, filed under the licensed chapter too.
    questionRow.bind(question.pyq, NEET, chapter.licensed, 'Past-year question', 'pyq'),
    env.DB.prepare(
      `insert into exam_papers (id, exam_id, year, status) values (?, ?, 2024, 'published')`,
    ).bind(paper, NEET),
    env.DB.prepare(
      `insert into paper_questions (paper_id, question_number, question_id) values (?, 1, ?)`,
    ).bind(paper, question.pyq),
    env.DB.prepare(`insert into question_bank_grants (school_id, kb_id) values (?, ?)`).bind(
      s.schoolA,
      kb.licensed,
    ),
    env.DB.prepare(`insert into plan_question_banks (plan_key, kb_id) values ('pro', ?)`).bind(
      kb.plan,
    ),
  ]);
});

const inSchool = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId });
/** The scope asVisitor() uses for people who may not be signed in. */
const visitor = () => createDb(env.DB, { userId: 'visitor' });

function bankFor(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('school_question_banks as a')
    .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .select('q.id')
    .where('a.school_id', '=', schoolId)
    .execute()
    .then((rows) => rows.map((r) => r.id));
}

/** Past-year questions as the public pages read them: through their paper. */
function throughPapers(db: TenantDb) {
  return db.query
    .selectFrom('exam_papers as p')
    .innerJoin('paper_questions as pq', 'pq.paper_id', 'p.id')
    .innerJoin('questions as q', 'q.id', 'pq.question_id')
    .select(['q.id', 'q.source'])
    .where('p.status', '=', 'published')
    .execute();
}

describe('tenant guard: question store access', () => {
  it('lets a licensed school read its collections’ questions, and no others', async () => {
    const a = await bankFor(inSchool(s.users.aTeacher, s.schoolA), s.schoolA);
    expect(a).toEqual(expect.arrayContaining([question.licensed, question.catalog, question.pyq]));
    expect(a).not.toContain(question.plan);
    const b = await bankFor(inSchool(s.users.bTeacher, s.schoolB), s.schoolB);
    expect(b).toContain(question.catalog);
    expect(b).not.toContain(question.licensed);
    expect(b).not.toContain(question.plan);
  });

  it('opens a plan’s collections to a school on that plan', async () => {
    await env.DB.prepare(
      `insert into school_plans (school_id, plan_key, source) values (?, 'pro', 'operator')`,
    )
      .bind(s.schoolB)
      .run();
    const b = await bankFor(inSchool(s.users.bTeacher, s.schoolB), s.schoolB);
    expect(b).toContain(question.plan);
    expect(b).not.toContain(question.licensed);
    await env.DB.prepare('delete from school_plans where school_id = ?').bind(s.schoolB).run();
  });

  it('opens only KiwiTeach’s own questions to a visitor, and only pinned to that source', () => {
    const from = (source: string) =>
      visitor()
        .query.selectFrom('questions')
        .select('stem')
        .where('source', '=', source as 'ai');
    expect(() => from('kiwiteach').compile()).not.toThrow();
    for (const source of ['import', 'ai', 'pyq']) {
      expect(() => from(source).compile()).toThrow(/not limited/);
    }
    expect(() =>
      visitor()
        .query.updateTable('questions')
        .set({ stem: 'x' })
        .where('source', '=', 'kiwiteach')
        .compile(),
    ).toThrow();
  });

  it('refuses an unlicensed school a bank question read by id or through its chapter', () => {
    const db = inSchool(s.users.bTeacher, s.schoolB).query;
    expect(() =>
      db.selectFrom('questions').select('stem').where('id', '=', question.licensed).compile(),
    ).toThrow(/not limited/);
    expect(() =>
      db
        .selectFrom('chapters as c')
        .innerJoin('questions as q', 'q.chapter_id', 'c.id')
        .select('q.stem')
        .where('c.kb_id', '=', kb.licensed)
        .compile(),
    ).toThrow(/not limited/);
    // Pinned to another school's collections: refused too.
    expect(() =>
      db
        .selectFrom('school_question_banks as a')
        .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
        .innerJoin('questions as q', 'q.chapter_id', 'c.id')
        .select('q.stem')
        .where('a.school_id', '=', s.schoolA)
        .compile(),
    ).toThrow(/not limited/);
  });

  it('refuses a signed-out visitor every question except through a paper', async () => {
    const db = visitor().query;
    expect(() =>
      db.selectFrom('questions').select('stem').where('id', '=', question.licensed).compile(),
    ).toThrow(/not limited/);
    expect(() =>
      db
        .selectFrom('chapters as c')
        .innerJoin('questions as q', 'q.chapter_id', 'c.id')
        .select('q.stem')
        .compile(),
    ).toThrow(/not limited/);
    expect(() =>
      db
        .selectFrom('questions_fts as f')
        .select('f.question_id')
        .where('f.question_id', '=', question.licensed)
        .compile(),
    ).toThrow(/not limited/);
    // Through papers only past-year questions come back: a bank question is in none.
    const rows = await throughPapers(visitor());
    expect(rows).toEqual([{ id: question.pyq, source: 'pyq' }]);
  });

  it('lets reviewers and operators read every question, and refuses schools every write', async () => {
    const staff = createDb(env.DB, { userId: s.users.outsider, platform: ['reviewer'] });
    const all = await staff.query.selectFrom('questions').select('id').execute();
    expect(all.map((r) => r.id)).toEqual(expect.arrayContaining(Object.values(question)));
    const db = inSchool(s.users.aOwner, s.schoolA).query;
    expect(() =>
      db
        .updateTable('questions')
        .set({ difficulty: 'easy' })
        .where('id', '=', question.licensed)
        .compile(),
    ).toThrow(/read-only/);
    expect(() =>
      db
        .insertInto('question_bank_grants')
        .values({ school_id: s.schoolA, kb_id: kb.catalog })
        .compile(),
    ).toThrow(/read-only/);
    expect(() =>
      db.deleteFrom('question_bank_grants').where('school_id', '=', s.schoolA).compile(),
    ).toThrow(/read-only/);
    // A reviewer corrects questions.
    expect(() =>
      staff.query
        .updateTable('questions')
        .set({ difficulty: 'easy' })
        .where('id', '=', question.licensed)
        .compile(),
    ).not.toThrow();
  });
});
