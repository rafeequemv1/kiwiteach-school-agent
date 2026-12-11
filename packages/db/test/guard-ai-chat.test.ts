import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** A teacher's AI chats are theirs alone, even to others in the same school. */
let s: Seed;
const chatId = crypto.randomUUID();

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      `insert into ai_chats (id, school_id, user_id, title) values (?, ?, ?, 'Photosynthesis')`,
    ).bind(chatId, s.schoolA, s.users.aTeacher),
    env.DB.prepare(
      `insert into ai_messages (chat_id, user_id, role, content) values (?, ?, 'user', 'Hello')`,
    ).bind(chatId, s.users.aTeacher),
  ]);
});

describe('ai chat rules', () => {
  it('lets the teacher read their own chat and messages', async () => {
    const db = createDb(env.DB, { userId: s.users.aTeacher, schoolId: s.schoolA }).query;
    const chats = await db
      .selectFrom('ai_chats')
      .select('id')
      .where('user_id', '=', s.users.aTeacher)
      .execute();
    expect(chats.map((c) => c.id)).toEqual([chatId]);
    const messages = await db
      .selectFrom('ai_messages')
      .select('content')
      .where('user_id', '=', s.users.aTeacher)
      .where('chat_id', '=', chatId)
      .execute();
    expect(messages).toHaveLength(1);
  });

  it('refuses a school-only pin, so colleagues and owners cannot read it', async () => {
    const owner = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA }).query;
    await expect(
      owner.selectFrom('ai_chats').select('id').where('school_id', '=', s.schoolA).execute(),
    ).rejects.toThrow();
    const mine = await owner
      .selectFrom('ai_chats')
      .select('id')
      .where('user_id', '=', s.users.aOwner)
      .execute();
    expect(mine).toEqual([]);
  });

  it('refuses writing a chat or message for someone else', async () => {
    const db = createDb(env.DB, { userId: s.users.bTeacher, schoolId: s.schoolB }).query;
    await expect(
      db
        .insertInto('ai_messages')
        .values({ chat_id: chatId, user_id: s.users.aTeacher, role: 'user', content: 'x' })
        .execute(),
    ).rejects.toThrow();
    await expect(
      db.updateTable('ai_chats').set({ title: 'mine now' }).where('id', '=', chatId).execute(),
    ).rejects.toThrow();
  });
});
