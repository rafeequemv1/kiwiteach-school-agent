import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, type PlatformRole } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Platform staff: reviewers and operators work across the whole bank, outside schools. */
let s: Seed;
const chapter = crypto.randomUUID();
const question = crypto.randomUUID();

beforeAll(async () => {
  s = await seedSchools();
  const kb = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Licensed', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Ch', '2026')`,
    ).bind(chapter, kb),
    env.DB.prepare(
      `insert into question_bank_neet (id, chapter_id, question_text, created_at, source, option_image_urls,
         visual_type, sample_key, student_batch, figure_high_density, concept_index, stem_image_urls,
         figure_layout, tags)
       values (?, ?, 'Q', '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
    ).bind(question, chapter),
  ]);
});

const as = (userId: string, platform?: PlatformRole[]) =>
  createDb(env.DB, { userId, platform }).query;

describe('tenant guard: platform staff', () => {
  it('lets reviewers read the whole bank, and nobody else', async () => {
    const rows = await as(s.users.outsider, ['reviewer'])
      .selectFrom('question_bank_neet')
      .select('id')
      .where('chapter_id', '=', chapter)
      .execute();
    expect(rows.map((r) => r.id)).toEqual([question]);
    expect(() =>
      as(s.users.outsider).selectFrom('question_bank_neet').select('id').compile(),
    ).toThrow(/not limited/);
  });

  it('lets a reviewer write only their own marks', async () => {
    const reviewer = as(s.users.aTeacher, ['reviewer']);
    const mark = { id: crypto.randomUUID(), question_id: question, quality_rating: 4 };
    expect(() =>
      reviewer
        .insertInto('question_review_marks')
        .values({ ...mark, reviewer_id: s.users.bTeacher })
        .compile(),
    ).toThrow(/not limited/);
    await reviewer
      .insertInto('question_review_marks')
      .values({ ...mark, reviewer_id: s.users.aTeacher })
      .execute();
    expect(() =>
      reviewer
        .updateTable('question_review_marks')
        .set({ notes: 'x' })
        .where('id', '=', mark.id)
        .compile(),
    ).toThrow(/not limited/);
    await reviewer
      .updateTable('question_review_marks')
      .set({ notes: 'fine' })
      .where('id', '=', mark.id)
      .where('reviewer_id', '=', s.users.aTeacher)
      .execute();
    expect(() =>
      reviewer
        .updateTable('question_review_marks')
        .set({ reviewer_id: s.users.bTeacher })
        .where('reviewer_id', '=', s.users.aTeacher)
        .compile(),
    ).toThrow(/cannot be updated/);
  });

  it('lets operators resolve any mark, and reviewers correct questions', async () => {
    await as(s.users.bOwner, ['operator'])
      .updateTable('question_review_marks')
      .set({ admin_status: 'approved' })
      .where('question_id', '=', question)
      .execute();
    await as(s.users.aTeacher, ['reviewer'])
      .updateTable('question_bank_neet')
      .set({ difficulty: 'Hard' })
      .where('id', '=', question)
      .execute();
    expect(() =>
      as(s.users.aTeacher)
        .updateTable('question_bank_neet')
        .set({ difficulty: 'Easy' })
        .where('id', '=', question)
        .compile(),
    ).toThrow(/read-only/);
  });

  it('lets only operators grant roles and question sets', () => {
    const reviewer = as(s.users.bOwner, ['reviewer']);
    expect(() =>
      reviewer
        .insertInto('platform_roles')
        .values({ user_id: s.users.bOwner, role: 'operator' })
        .compile(),
    ).toThrow(/read-only/);
    expect(() =>
      reviewer
        .insertInto('question_bank_grants')
        .values({ school_id: s.schoolA, kb_id: 'x' })
        .compile(),
    ).toThrow(/read-only|not limited/);
    const operator = as(s.users.bOwner, ['operator']);
    expect(() =>
      operator
        .insertInto('question_bank_grants')
        .values({ school_id: s.schoolA, kb_id: 'x' })
        .compile(),
    ).not.toThrow();
  });

  it("reads a user's own roles only", () => {
    const db = as(s.users.aTeacher);
    expect(() =>
      db
        .selectFrom('platform_roles')
        .select('role')
        .where('user_id', '=', s.users.aTeacher)
        .compile(),
    ).not.toThrow();
    expect(() => db.selectFrom('platform_roles').select('role').compile()).toThrow(/not limited/);
  });

  it('lets only operators record payouts; reviewers read their own', async () => {
    const payout = {
      id: crypto.randomUUID(),
      reviewer_id: s.users.aTeacher,
      amount_rupees: 500,
      paid_at: 1_800_000_000,
      paid_by: s.users.outsider,
    };
    expect(() =>
      as(s.users.aTeacher, ['reviewer']).insertInto('reviewer_payouts').values(payout).compile(),
    ).toThrow();
    await as(s.users.outsider, ['operator'])
      .insertInto('reviewer_payouts')
      .values(payout)
      .execute();
    const own = await as(s.users.aTeacher, ['reviewer'])
      .selectFrom('reviewer_payouts')
      .select('amount_rupees')
      .where('reviewer_id', '=', s.users.aTeacher)
      .execute();
    expect(own).toEqual([{ amount_rupees: 500 }]);
    expect(() =>
      as(s.users.bTeacher, ['reviewer']).selectFrom('reviewer_payouts').select('id').compile(),
    ).toThrow(/not limited/);
  });
});
