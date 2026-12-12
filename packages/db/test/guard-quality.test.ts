import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, type PlatformRole } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Question usage is each school's own; embeddings and quality checks are operators'. */
let s: Seed;
const question = crypto.randomUUID();

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      `insert into question_bank_neet (id, question_text, created_at, source, option_image_urls, visual_type,
         sample_key, student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, 'Q', '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
    ).bind(question),
    env.DB.prepare(
      `insert into question_usage (school_id, question_id, kind, source_id) values (?, ?, 'class_test', 't1')`,
    ).bind(s.schoolA, question),
    env.DB.prepare(
      `insert into question_embeddings (source, question_id, model, dims, vector, text_hash)
       values ('bank', ?, 'm', 1, x'0000803f', 'h')`,
    ).bind(question),
  ]);
});

const inSchool = (userId: string, schoolId: string) => createDb(env.DB, { userId, schoolId }).query;
const staff = (platform: PlatformRole[]) =>
  createDb(env.DB, { userId: s.users.outsider, platform }).query;

describe('question usage rules', () => {
  it('lets a school read and write only its own usage', async () => {
    const a = inSchool(s.users.aTeacher, s.schoolA);
    const mine = await a
      .selectFrom('question_usage')
      .select('question_id')
      .where('school_id', '=', s.schoolA)
      .execute();
    expect(mine).toHaveLength(1);
    const b = inSchool(s.users.bTeacher, s.schoolB);
    await expect(
      b
        .selectFrom('question_usage')
        .select('question_id')
        .where('school_id', '=', s.schoolA)
        .execute(),
    ).rejects.toThrow();
    await expect(b.selectFrom('question_usage').select('question_id').execute()).rejects.toThrow();
    await expect(
      b
        .insertInto('question_usage')
        .values({ school_id: s.schoolA, question_id: question, kind: 'paper', source_id: 'x' })
        .execute(),
    ).rejects.toThrow();
  });
});

describe('embedding and quality rules', () => {
  it('keeps them from schools and reviewers, except clearing an embedding', async () => {
    const teacher = inSchool(s.users.aTeacher, s.schoolA);
    await expect(
      teacher.selectFrom('question_embeddings').select('question_id').execute(),
    ).rejects.toThrow();
    await expect(
      teacher.selectFrom('question_quality_findings').select('id').execute(),
    ).rejects.toThrow();
    const reviewer = staff(['reviewer']);
    await expect(
      reviewer.selectFrom('question_embeddings').select('question_id').execute(),
    ).rejects.toThrow();
    await expect(
      reviewer.selectFrom('question_quality_checks').select('question_id').execute(),
    ).rejects.toThrow();
    await reviewer
      .deleteFrom('question_embeddings')
      .where('source', '=', 'bank')
      .where('question_id', '=', question)
      .execute();
    const operator = staff(['operator']);
    expect(
      await operator.selectFrom('question_embeddings').select('question_id').execute(),
    ).toEqual([]);
  });
});
