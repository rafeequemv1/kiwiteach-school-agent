import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Skills and memory notes belong to one teacher, in every school. */
let s: Seed;
const skillId = crypto.randomUUID();

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      `insert into ai_skills (id, user_id, name, instructions) values (?, ?, 'Plan', 'Use 5E')`,
    ).bind(skillId, s.users.aTeacher),
    env.DB.prepare(`insert into ai_memories (user_id, content) values (?, 'Class 9')`).bind(
      s.users.aTeacher,
    ),
  ]);
});

describe('ai skills rules', () => {
  it('lets the teacher read their own skills and notes', async () => {
    const db = createDb(env.DB, { userId: s.users.aTeacher }).query;
    const skills = await db
      .selectFrom('ai_skills')
      .select('id')
      .where('user_id', '=', s.users.aTeacher)
      .execute();
    expect(skills.map((r) => r.id)).toEqual([skillId]);
    const notes = await db
      .selectFrom('ai_memories')
      .select('content')
      .where('user_id', '=', s.users.aTeacher)
      .execute();
    expect(notes).toEqual([{ content: 'Class 9' }]);
  });

  it('refuses anyone else, even the school owner', async () => {
    const owner = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA }).query;
    await expect(owner.selectFrom('ai_skills').select('id').execute()).rejects.toThrow();
    expect(
      await owner
        .selectFrom('ai_memories')
        .select('id')
        .where('user_id', '=', s.users.aOwner)
        .execute(),
    ).toEqual([]);
    await expect(
      owner
        .insertInto('ai_memories')
        .values({ user_id: s.users.aTeacher, content: 'planted' })
        .execute(),
    ).rejects.toThrow();
  });

  it('caps a teacher at 30 notes', async () => {
    const stmts = Array.from({ length: 29 }, (_, i) =>
      env.DB.prepare(`insert into ai_memories (user_id, content) values (?, ?)`).bind(
        s.users.aTeacher,
        `note ${i}`,
      ),
    );
    await env.DB.batch(stmts);
    await expect(
      env.DB.prepare(`insert into ai_memories (user_id, content) values (?, 'one more')`)
        .bind(s.users.aTeacher)
        .run(),
    ).rejects.toThrow(/memory_limit/);
  });
});
