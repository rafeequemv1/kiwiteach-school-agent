import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Admin labs: server errors and platform AI skills (migrations 0065 and 0066). */
let s: Seed;
const SKILL_ON = '00000000-0000-4000-8000-0000000000a1';
const SKILL_OFF = '00000000-0000-4000-8000-0000000000a2';

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      "insert into platform_skills (id, name, instructions) values (?, 'On', 'Do it')",
    ).bind(SKILL_ON),
    env.DB.prepare(
      "insert into platform_skills (id, name, instructions, status) values (?, 'Off', 'No', 'disabled')",
    ).bind(SKILL_OFF),
  ]);
});

describe('app_errors', () => {
  it('lets a user record only their own errors, and only operators read them all', async () => {
    const teacher = createDb(env.DB, { userId: s.users.aTeacher }).query;
    const row = { status: 500, code: 'internal', method: 'GET', route: '/api/x' };
    await teacher
      .insertInto('app_errors')
      .values({ ...row, user_id: s.users.aTeacher })
      .execute();
    await expect(
      teacher
        .insertInto('app_errors')
        .values({ ...row, user_id: s.users.bTeacher })
        .execute(),
    ).rejects.toThrow();
    await expect(teacher.selectFrom('app_errors').select('id').execute()).rejects.toThrow();
    const operator = createDb(env.DB, { userId: s.users.outsider, platform: ['operator'] }).query;
    expect(await operator.selectFrom('app_errors').select('code').execute()).toHaveLength(1);
    const reviewer = createDb(env.DB, { userId: s.users.outsider, platform: ['reviewer'] }).query;
    await expect(reviewer.selectFrom('app_errors').select('id').execute()).rejects.toThrow();
  });
});

describe('platform_skills', () => {
  it('shows teachers only enabled skills and keeps writes to operators', async () => {
    const teacher = createDb(env.DB, { userId: s.users.aTeacher }).query;
    const on = await teacher
      .selectFrom('platform_skills')
      .select('name')
      .where('status', '=', 'enabled')
      .execute();
    expect(on.map((r) => r.name)).toEqual(['On']);
    await expect(teacher.selectFrom('platform_skills').select('name').execute()).rejects.toThrow();
    await expect(
      teacher
        .updateTable('platform_skills')
        .set({ name: 'Mine' })
        .where('status', '=', 'enabled')
        .execute(),
    ).rejects.toThrow();
    const operator = createDb(env.DB, { userId: s.users.outsider, platform: ['operator'] }).query;
    expect(await operator.selectFrom('platform_skills').select('id').execute()).toHaveLength(2);
    await operator
      .updateTable('platform_skills')
      .set({ status: 'enabled' })
      .where('id', '=', SKILL_OFF)
      .execute();
  });

  it('remembers which platform skill a teacher installed, and forgets a deleted one', async () => {
    const teacher = createDb(env.DB, { userId: s.users.aTeacher }).query;
    const id = crypto.randomUUID();
    await teacher
      .insertInto('ai_skills')
      .values({
        id,
        user_id: s.users.aTeacher,
        name: 'On',
        instructions: 'Do it',
        platform_skill_id: SKILL_ON,
      })
      .execute();
    const operator = createDb(env.DB, { userId: s.users.outsider, platform: ['operator'] }).query;
    await operator.deleteFrom('platform_skills').where('id', '=', SKILL_ON).execute();
    const mine = await teacher
      .selectFrom('ai_skills')
      .select('platform_skill_id')
      .where('id', '=', id)
      .where('user_id', '=', s.users.aTeacher)
      .executeTakeFirstOrThrow();
    expect(mine.platform_skill_id).toBeNull();
  });
});
