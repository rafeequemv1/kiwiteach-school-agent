import { env } from 'cloudflare:workers';
import type { ChatEvent, ChatResponse, SavedOutput, SavedOutputSummary } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { call, callAs, type ErrorJson, seed, sessionFor } from './support';

/** Charts from the school's data, and the AI chat's saved outputs (decks, mind maps, charts). */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const chats = `/api/schools/${school}/chats`;
const outputs = `/api/schools/${school}/ai/outputs`;
const id = () => crypto.randomUUID();

beforeAll(async () => {
  await env.DB.prepare('update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?')
    .bind(school)
    .run();
  const made = await callAs<{ class: { id: string } }>(teacher, `/api/schools/${school}/classes`, {
    method: 'POST',
    body: { name: '10 B' },
  });
  const classId = made.body.class.id;
  const student = id();
  const now = Math.floor(Date.now() / 1000);
  const exams = [id(), id()];
  await env.DB.batch([
    env.DB.prepare(
      `insert into school_students (id, school_id, class_id, name, roll_number, user_id) values (?, ?, ?, 'Asha', '1', ?)`,
    ).bind(student, school, classId, seed.users.aStudent),
    ...exams.flatMap((examId, i) => [
      env.DB.prepare(
        `insert into online_exams (id, school_id, created_by, name, school_name, code, opens_at, closes_at,
           duration_minutes, marks_correct, marks_wrong, shuffle, results, question_count)
         values (?, ?, ?, ?, 'Alpha', ?, ?, ?, 30, 4, 1, 0, 'on_submit', 10)`,
      ).bind(
        examId,
        school,
        teacher,
        `Unit test ${i + 1}`,
        `CODE${i}${examId.slice(0, 5)}`,
        now - 86_400 * (3 - i),
        now - 3600 * (10 - i),
      ),
      env.DB.prepare(
        'insert into exam_classes (exam_id, class_id, school_id) values (?, ?, ?)',
      ).bind(examId, classId, school),
      env.DB.prepare(
        `insert into exam_attempts (exam_id, user_id, attempt_no, school_id, student_name, status, started_at, deadline, submitted_at, score)
         values (?, ?, 1, ?, 'Asha', 'submitted', ?, ?, ?, ?)`,
      ).bind(
        examId,
        seed.users.aStudent,
        school,
        now - 7200,
        now - 3600,
        now - 3600,
        i === 0 ? 20 : 30,
      ),
    ]),
  ]);
});

async function ask(question: string, extra: Record<string, unknown> = {}, chatId = id()) {
  const res = await call(`${chats}/${chatId}/ask`, {
    method: 'POST',
    body: { question, ...extra },
    session: await sessionFor(teacher),
  });
  const text = await res.text();
  const events = text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ChatEvent);
  return { chatId, status: res.status, events };
}

const list = async (userId = teacher) =>
  callAs<{ outputs: SavedOutputSummary[] } & ErrorJson>(userId, outputs);

describe('charts in answers', () => {
  it('draws a chart from real results, saves it with the answer and in Saved', async () => {
    const r = await ask('Show a chart of how my class did');
    expect(r.status).toBe(200);
    const chart = r.events.find((e) => e.type === 'chart');
    expect(chart).toMatchObject({
      type: 'chart',
      chart: {
        type: 'line',
        labels: ['Unit test 1', 'Unit test 2'],
        series: [{ label: 'Average %', data: [50, 75] }],
        unit: '%',
      },
    });
    const chat = await callAs<z.infer<typeof ChatResponse>>(teacher, `${chats}/${r.chatId}`);
    expect(chat.body.messages[1]?.meta?.charts[0]?.labels).toHaveLength(2);
    const saved = await list();
    const item = saved.body.outputs.find((o) => o.kind === 'chart' && o.chatId === r.chatId);
    expect(item?.title).toContain('average score by exam');
  });

  it('refuses bad chart arguments without failing the answer', async () => {
    const r = await ask('Plot it [[tool:make_chart {"metric":"exam_averages"}]]');
    const step = r.events.find((e) => e.type === 'step' && !e.running);
    expect(step).toMatchObject({ step: { name: 'make_chart', ok: false } });
    expect(r.events.some((e) => e.type === 'chart')).toBe(false);
    expect(r.events.at(-1)?.type).toBe('done');
  });
});

describe('saved outputs', () => {
  it('keeps a slide deck the chat made', async () => {
    const r = await ask('Slides on atoms', { format: 'slides' });
    expect(r.events.at(-1)?.type).toBe('done');
    const saved = await list();
    const deck = saved.body.outputs.find((o) => o.chatId === r.chatId);
    expect(deck).toMatchObject({ kind: 'slides', title: 'Atoms' });
    const one = await callAs<{ output: SavedOutput }>(teacher, `${outputs}/${deck?.id}`);
    expect(one.body.output.body).toContain('# Parts of an atom');
  });

  it('saves, edits (into R2 when long) and deletes, for the teacher only', async () => {
    const made = await callAs<{ output: SavedOutputSummary }>(teacher, outputs, {
      method: 'POST',
      body: { kind: 'slides', title: 'Light', body: '# Light\n- Rays' },
    });
    expect(made.status).toBe(201);
    const path = `${outputs}/${made.body.output.id}`;

    const long = `# Light\n${'- A long bullet about reflection and refraction\n'.repeat(1200)}`;
    expect(long.length).toBeGreaterThan(32_000);
    const edited = await callAs<{ output: SavedOutputSummary }>(teacher, path, {
      method: 'PATCH',
      body: { title: 'Light and optics', body: long },
    });
    expect(edited.status).toBe(200);
    expect(edited.body.output.title).toBe('Light and optics');
    const row = await env.DB.prepare('select body, r2_key from ai_saved_outputs where id = ?')
      .bind(made.body.output.id)
      .first<{ body: string | null; r2_key: string | null }>();
    expect(row?.body).toBeNull();
    expect(row?.r2_key).toMatch(/^ai-outputs\//);
    const back = await callAs<{ output: SavedOutput }>(teacher, path);
    expect(back.body.output.body).toBe(long);

    // A colleague in the same school, an outsider and a student cannot reach it.
    expect((await callAs(seed.users.both, path)).status).toBe(404);
    expect((await callAs(seed.users.both, path, { method: 'DELETE' })).status).toBe(404);
    expect((await callAs(seed.users.bTeacher, path)).status).toBe(404);
    expect((await list(seed.users.bTeacher)).status).toBe(404);
    expect((await callAs(seed.users.aStudent, path)).status).toBe(403);
    const colleague = await list(seed.users.both);
    expect(colleague.body.outputs.some((o) => o.id === made.body.output.id)).toBe(false);

    const gone = await callAs(teacher, path, { method: 'DELETE' });
    expect(gone.status).toBe(200);
    expect((await callAs(teacher, path)).status).toBe(404);
    expect(await env.FILES.get(row?.r2_key ?? '')).toBeNull();
  });

  it('checks that a chart body is a chart', async () => {
    const bad = await callAs<ErrorJson>(teacher, outputs, {
      method: 'POST',
      body: { kind: 'chart', title: 'x', body: '{"nope":1}' },
    });
    expect(bad.status).toBe(400);
    const good = await callAs(teacher, outputs, {
      method: 'POST',
      body: {
        kind: 'chart',
        title: 'Marks',
        body: JSON.stringify({
          title: 'Marks',
          type: 'pie',
          labels: ['A', 'B'],
          series: [{ label: 'n', data: [1, 2] }],
          unit: null,
        }),
      },
    });
    expect(good.status).toBe(201);
  });
});
