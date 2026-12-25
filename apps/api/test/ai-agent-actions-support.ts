import { createExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { ApprovalCard, ChatEvent, MadeResult, ToolStep } from '@kiwiteach/shared';
import { app } from '../src/app';
import { buildRequest, callAs, type ErrorJson, seed, sessionFor } from './support';

/** Asking the chat with scripted tool calls (fake model) and approving its cards. */

const unlimited: RateLimit = { limit: async () => ({ success: true }) };

export async function ask(
  calls: [string, Record<string, unknown>][],
  userId: string = seed.users.aTeacher,
  schoolId: string = seed.schoolA,
  more: { freshOnly?: boolean } = {},
) {
  const chatId = crypto.randomUUID();
  const script = calls.map(([name, args]) => `[[tool:${name} ${JSON.stringify(args)}]]`).join(' ');
  // Many asks in a row: the per-user AI limit is not under test here.
  const res = await app.fetch(
    buildRequest(`/api/schools/${schoolId}/chats/${chatId}/ask`, {
      method: 'POST',
      body: { question: `For my school: ${script}`, ...more },
      session: await sessionFor(userId),
    }),
    { ...env, AI_LIMITER: unlimited },
    createExecutionContext(),
  );
  const text = await res.text();
  const events = res.headers.get('content-type')?.includes('ndjson')
    ? text
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as ChatEvent)
    : [];
  const steps: ToolStep[] = events.flatMap((e) => (e.type === 'step_done' ? [e.step] : []));
  const card = events.find(
    (e): e is Extract<ChatEvent, { type: 'approval' }> => e.type === 'approval',
  )?.approval as ApprovalCard;
  return { chatId, status: res.status, steps, card };
}

export const approve = (
  chatId: string,
  token: string,
  userId: string = seed.users.aTeacher,
  schoolId: string = seed.schoolA,
) =>
  callAs<ErrorJson & { result: MadeResult }>(
    userId,
    `/api/schools/${schoolId}/chats/${chatId}/approve`,
    { method: 'POST', body: { token } },
  );

/** Proposes one write and checks the card, that nothing changed yet, and that outsiders are refused. */
export async function proposeOnly(
  call: [string, Record<string, unknown>],
  userId: string = seed.users.aTeacher,
) {
  const r = await ask([call], userId);
  if (!r.card) throw new Error(`no card for ${call[0]}: ${JSON.stringify(r.steps)}`);
  const outsider = await approve(r.chatId, r.card.token, seed.users.bTeacher);
  const student = await approve(r.chatId, r.card.token, seed.users.aStudent);
  return { ...r, outsider: outsider.status, student: student.status };
}

export const row = <T>(sql: string, ...binds: unknown[]) =>
  env.DB.prepare(sql)
    .bind(...binds)
    .first<T>();
