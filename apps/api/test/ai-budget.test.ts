import { env } from 'cloudflare:workers';
import type { ChatEvent } from '@kiwiteach/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DAILY_QUESTIONS } from '../src/ai/ask';
import { DEFAULT_AI_PLATFORM_MONTHLY_LIMIT_MICROS } from '../src/config';
import { call, type ErrorJson, seed, sessionFor } from './support';

/** The platform-wide AI ceiling, settling spend when saving fails, and the daily limit. */

const school = seed.schoolA;
const month = () => new Date().toISOString().slice(0, 7);
const id = () => crypto.randomUUID();

async function ask(userId: string, question: string) {
  const chatId = id();
  const res = await call(`/api/schools/${school}/chats/${chatId}/ask`, {
    method: 'POST',
    body: { question },
    session: await sessionFor(userId),
  });
  const text = await res.text();
  if (!res.headers.get('content-type')?.includes('ndjson')) {
    return { chatId, status: res.status, events: [], error: JSON.parse(text) as ErrorJson };
  }
  const events = text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ChatEvent);
  return { chatId, status: res.status, events, error: null };
}

const row = <T>(query: string, ...binds: unknown[]) =>
  env.DB.prepare(query)
    .bind(...binds)
    .first<T>();

const spend = () =>
  row<{ school: number; platform: number; platformSpent: number }>(
    `select (select reserved_micros from ai_spend where school_id = ?1 and month = ?2) school,
            (select reserved_micros from ai_platform_spend where month = ?2) platform,
            (select spent_micros from ai_platform_spend where month = ?2) platformSpent`,
    school,
    month(),
  );

beforeAll(async () => {
  await env.DB.prepare('update ai_budgets set monthly_limit_micros = 5000000 where school_id = ?')
    .bind(school)
    .run();
});
beforeEach(async () => {
  await env.DB.prepare('delete from ai_platform_spend').run();
});

describe('platform-wide AI ceiling', () => {
  it('refuses everyone once the month is used up, booking nothing', async () => {
    await env.DB.prepare('insert into ai_platform_spend (month, spent_micros) values (?, ?)')
      .bind(month(), DEFAULT_AI_PLATFORM_MONTHLY_LIMIT_MICROS)
      .run();
    const r = await ask(seed.users.aTeacher, 'Anything?');
    expect(r.status).toBe(503);
    expect(r.error?.error.code).toBe('ai_platform_limit');
    const saved = await row<{ n: number }>(
      'select count(*) n from ai_chats where id = ?',
      r.chatId,
    );
    expect(saved?.n).toBe(0);
    expect(await spend()).toMatchObject({ school: 0, platform: 0 });
  });

  it('books each answer against the platform total too', async () => {
    const r = await ask(seed.users.aTeacher, 'Explain osmosis');
    expect(r.events.at(-1)?.type).toBe('done');
    const after = await spend();
    expect(after).toMatchObject({ school: 0, platform: 0 });
    expect(after?.platformSpent).toBeGreaterThan(0);
  });
});

describe('settling spend', () => {
  it('releases both reservations even when the answer cannot be saved', async () => {
    await env.DB.prepare(
      `create trigger test_fail_answer before insert on ai_messages
       when new.role = 'assistant' and new.content like '%FAIL-SAVE%'
       begin select raise(abort, 'test failure'); end`,
    ).run();
    try {
      const r = await ask(seed.users.aTeacher, 'FAIL-SAVE this one');
      expect(r.status).toBe(200);
      const answers = await row<{ n: number }>(
        `select count(*) n from ai_messages where chat_id = ? and role = 'assistant'`,
        r.chatId,
      );
      expect(answers?.n).toBe(0);
      const after = await spend();
      expect(after).toMatchObject({ school: 0, platform: 0 });
      expect(after?.platformSpent).toBeGreaterThan(0);
      const usage = await row<{ n: number }>(
        `select count(*) n from ai_usage where user_id = ? and task = 'chat'`,
        seed.users.aTeacher,
      );
      expect(usage?.n).toBeGreaterThan(0);
    } finally {
      await env.DB.prepare('drop trigger test_fail_answer').run();
    }
  });
});

describe('daily question limit', () => {
  it('counts questions in ai_usage, so deleting chats does not reset it', async () => {
    const teacher = seed.users.both;
    const first = await ask(teacher, 'One question');
    expect(first.events.at(-1)?.type).toBe('done');
    // Deleting the chat removes its messages, but not the usage.
    const del = await call(`/api/schools/${school}/chats/${first.chatId}`, {
      method: 'DELETE',
      session: await sessionFor(teacher),
    });
    expect(del.status).toBe(200);
    const now = Math.floor(Date.now() / 1000);
    await env.DB.batch(
      Array.from({ length: DAILY_QUESTIONS - 1 }, () =>
        env.DB.prepare(
          `insert into ai_usage (school_id, user_id, task, model, created_at)
           values (?, ?, 'chat', 'fake', ?)`,
        ).bind(school, teacher, now - 60),
      ),
    );
    const r = await ask(teacher, 'One more');
    expect(r.status).toBe(429);
    expect(r.error?.error.code).toBe('ai_daily_limit');
  });
});
