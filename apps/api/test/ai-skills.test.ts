import { env } from 'cloudflare:workers';
import type { ChatEvent, MemoriesResponse, SkillResponse, SkillsResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { call, callAs, seed, sessionFor } from './support';

/** A teacher's own skills and memory notes, and their use in the AI chat (fake model). */

const teacher = seed.users.bTeacher;
const other = seed.users.aTeacher;
const school = seed.schoolB;

beforeAll(async () => {
  await env.DB.prepare('update ai_budgets set monthly_limit_micros = 5000000 where school_id = ?')
    .bind(school)
    .run();
});

async function ask(chatId: string, body: Record<string, unknown>) {
  const res = await call(`/api/schools/${school}/chats/${chatId}/ask`, {
    method: 'POST',
    body,
    session: await sessionFor(teacher),
  });
  const text = await res.text();
  if (!res.headers.get('content-type')?.includes('ndjson')) return { status: res.status, text };
  const events = text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ChatEvent);
  return {
    status: res.status,
    events,
    text: events.map((e) => (e.type === 'delta' ? e.text : '')).join(''),
  };
}

describe('ai skills and memory', () => {
  let skillId = '';

  it('creates, edits and lists a skill that only its teacher can see', async () => {
    const made = await callAs<z.infer<typeof SkillResponse>>(teacher, '/api/ai/skills', {
      method: 'POST',
      body: { name: 'Lesson plan', instructions: 'Use our 5E lesson plan format.' },
    });
    expect(made.status).toBe(200);
    skillId = made.body.skill.id;
    const edited = await callAs<z.infer<typeof SkillResponse>>(
      teacher,
      `/api/ai/skills/${skillId}`,
      {
        method: 'PATCH',
        body: { name: 'Lesson plan (5E)', instructions: 'Use our 5E lesson plan format.' },
      },
    );
    expect(edited.body.skill.name).toBe('Lesson plan (5E)');
    const mine = await callAs<z.infer<typeof SkillsResponse>>(teacher, '/api/ai/skills');
    expect(mine.body.skills.map((s) => s.id)).toEqual([skillId]);
    const theirs = await callAs<z.infer<typeof SkillsResponse>>(other, '/api/ai/skills');
    expect(theirs.body.skills).toEqual([]);
    expect((await callAs(other, `/api/ai/skills/${skillId}`, { method: 'DELETE' })).status).toBe(
      404,
    );
  });

  it('keeps memory notes and puts them and the skill in the chat prompt', async () => {
    const note = await callAs(teacher, '/api/ai/memories', {
      method: 'POST',
      body: { content: 'I teach Class 9 Science (CBSE).' },
    });
    expect(note.status).toBe(200);

    const chatId = crypto.randomUUID();
    const first = await ask(chatId, { question: 'Plan a lesson on atoms', skillId });
    expect(first.status).toBe(200);
    expect(first.text).toContain('Using the skill Lesson plan (5E).');
    expect(first.text).toContain('I remember 1 note.');
    const chatEvent = first.events?.[0];
    expect(chatEvent?.type === 'chat' && chatEvent.chat.skillId).toBe(skillId);

    // The chat keeps its skill until the teacher switches it off.
    expect((await ask(chatId, { question: 'And molecules?' })).text).toContain('Using the skill');
    expect((await ask(chatId, { question: 'Plain now', skillId: null })).text).not.toContain(
      'Using the skill',
    );
  });

  it('refuses someone else’s skill and students', async () => {
    const theirs = await callAs<z.infer<typeof SkillResponse>>(other, '/api/ai/skills', {
      method: 'POST',
      body: { name: 'Mine', instructions: 'Secret format.' },
    });
    const r = await ask(crypto.randomUUID(), {
      question: 'Hi',
      skillId: theirs.body.skill.id,
    });
    expect(r.status).toBe(404);
    expect(r.text).toContain('skill_not_found');

    const student = crypto.randomUUID();
    await sessionFor(student);
    await env.DB.prepare(`update users set account_type = 'student' where id = ?`)
      .bind(student)
      .run();
    expect((await callAs(student, '/api/ai/skills')).status).toBe(403);
  });

  it('deletes a skill (its chats go plain) and a memory note', async () => {
    expect((await callAs(teacher, `/api/ai/skills/${skillId}`, { method: 'DELETE' })).status).toBe(
      200,
    );
    const notes = await callAs<z.infer<typeof MemoriesResponse>>(teacher, '/api/ai/memories');
    const noteId = notes.body.memories[0]?.id;
    expect((await callAs(teacher, `/api/ai/memories/${noteId}`, { method: 'DELETE' })).status).toBe(
      200,
    );
    expect(
      (await callAs<z.infer<typeof MemoriesResponse>>(teacher, '/api/ai/memories')).body.memories,
    ).toEqual([]);
  });
});

describe('answer formats', () => {
  it('asks the model for a slide deck or a mind map block', async () => {
    const slides = await ask(crypto.randomUUID(), { question: 'Atoms', format: 'slides' });
    expect(slides.text).toContain('```slides\n# Atoms');
    const map = await ask(crypto.randomUUID(), { question: 'Atoms', format: 'mindmap' });
    expect(map.text).toContain('```mindmap\n- Atoms');
    const plain = await ask(crypto.randomUUID(), { question: 'Atoms' });
    expect(plain.text).not.toContain('```');
  });
});
