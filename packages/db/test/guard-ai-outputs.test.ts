import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Saved AI outputs and MCP servers belong to one teacher; nobody else reaches them. */
let s: Seed;
const outputId = crypto.randomUUID();
const serverId = crypto.randomUUID();

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      `insert into ai_saved_outputs (id, school_id, user_id, kind, title, body)
       values (?, ?, ?, 'slides', 'Atoms', '# Atoms')`,
    ).bind(outputId, s.schoolA, s.users.aTeacher),
    env.DB.prepare(
      `insert into mcp_servers (id, school_id, user_id, name, url) values (?, ?, ?, 'Notes', 'https://mcp.example.com/')`,
    ).bind(serverId, s.schoolA, s.users.aTeacher),
  ]);
});

describe('ai outputs and mcp rules', () => {
  it('lets the teacher read their own rows', async () => {
    const db = createDb(env.DB, { userId: s.users.aTeacher, schoolId: s.schoolA }).query;
    const outputs = await db
      .selectFrom('ai_saved_outputs')
      .select('id')
      .where('user_id', '=', s.users.aTeacher)
      .execute();
    expect(outputs.map((r) => r.id)).toEqual([outputId]);
    const servers = await db
      .selectFrom('mcp_servers')
      .select('id')
      .where('user_id', '=', s.users.aTeacher)
      .execute();
    expect(servers.map((r) => r.id)).toEqual([serverId]);
  });

  it('refuses the school owner, even pinned to the school', async () => {
    const owner = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA }).query;
    for (const table of ['ai_saved_outputs', 'mcp_servers'] as const) {
      await expect(
        owner.selectFrom(table).select('id').where('school_id', '=', s.schoolA).execute(),
      ).rejects.toThrow();
      expect(
        await owner.selectFrom(table).select('id').where('user_id', '=', s.users.aOwner).execute(),
      ).toEqual([]);
    }
    await expect(
      owner
        .insertInto('mcp_servers')
        .values({
          id: crypto.randomUUID(),
          school_id: s.schoolA,
          user_id: s.users.aTeacher,
          name: 'planted',
          url: 'https://evil.example.com/',
        })
        .execute(),
    ).rejects.toThrow();
  });

  it('accepts only https URLs and one place for a body', async () => {
    await expect(
      env.DB.prepare(
        `insert into mcp_servers (id, school_id, user_id, name, url) values (?, ?, ?, 'x', 'http://mcp.example.com/')`,
      )
        .bind(crypto.randomUUID(), s.schoolA, s.users.aTeacher)
        .run(),
    ).rejects.toThrow();
    await expect(
      env.DB.prepare(
        `insert into ai_saved_outputs (id, school_id, user_id, kind, title, body, r2_key)
         values (?, ?, ?, 'chart', 't', '{}', 'k')`,
      )
        .bind(crypto.randomUUID(), s.schoolA, s.users.aTeacher)
        .run(),
    ).rejects.toThrow();
  });
});
