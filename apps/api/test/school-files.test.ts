import { runDurableObjectAlarm } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { purgeStep } from '../src/lib/school-files';
import { call, seed, sessionFor } from './support';

/** Deleting a school removes its files from R2, and only its files, in a background job. */

async function drain(name: string, max = 50) {
  const stub = env.JOB_RUNNER.getByName(name);
  for (let i = 0; i < max; i++) {
    const state = await stub.status();
    if (state && state.status !== 'running') return state;
    if (!(await runDurableObjectAlarm(stub))) await new Promise((r) => setTimeout(r, 20));
  }
  return stub.status();
}

const u = seed.users;
const keys = async (prefix: string) => (await env.FILES.list({ prefix })).objects.map((o) => o.key);

describe('school files', () => {
  it('deletes the school’s logo, chat files, saved outputs and exam papers with it', async () => {
    const target = seed.schoolB;
    const other = seed.schoolA;
    const exam = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);
    await env.DB.prepare(
      `insert into online_exams (id, school_id, created_by, name, school_name, code, opens_at, closes_at,
        duration_minutes, marks_correct, marks_wrong, shuffle, results, question_count)
       values (?, ?, ?, 'Unit test', 'B', ?, ?, ?, 30, 4, 1, 0, 'on_submit', 1)`,
    )
      .bind(exam, target, u.bOwner, crypto.randomUUID().slice(0, 10), now, now + 3600)
      .run();
    const mine = [
      `school-logos/${target}/abc`,
      `ai-outputs/${target}/${u.bOwner}/x-1.txt`,
      `ai-files/${target}/f1`,
      `online-exams/${exam}/paper.json`,
      `online-exams/${exam}/key.json`,
    ];
    const theirs = [`school-logos/${other}/abc`, `ai-outputs/${other}/${u.aOwner}/y-1.txt`];
    await Promise.all([...mine, ...theirs].map((k) => env.FILES.put(k, 'x')));

    const slug = (
      await env.DB.prepare('select slug from schools where id = ?')
        .bind(target)
        .first<{ slug: string }>()
    )?.slug;
    const res = await call(`/api/schools/${target}/delete`, {
      method: 'POST',
      body: { slug },
      session: await sessionFor(u.bOwner),
    });
    expect(res.status).toBe(200);
    const state = await drain(`purge.${target}`);
    expect(state?.status).toBe('done');
    for (const k of mine) expect(await env.FILES.head(k)).toBeNull();
    for (const k of theirs) expect(await env.FILES.head(k)).not.toBeNull();
  });

  it('works through more files than one listing returns, stopping and resuming', async () => {
    const school = crypto.randomUUID();
    const prefix = `ai-files/${school}/`;
    const count = 1205;
    await Promise.all(Array.from({ length: count }, (_, i) => env.FILES.put(`${prefix}${i}`, 'x')));
    const task = { kind: 'purge' as const, schoolId: school, examIds: [], userId: u.aOwner };
    let total = 0;
    let steps = 0;
    for (;;) {
      steps++;
      // One page per step, so the files take several steps, as a large school would.
      const out = await purgeStep(env.FILES, task, 1);
      total += out.done;
      if (out.status === 'done') break;
      expect(steps).toBeLessThan(10);
    }
    expect(steps).toBeGreaterThan(1);
    expect(total).toBe(count);
    expect(await keys(prefix)).toEqual([]);
  }, 60_000); // 1205 local R2 writes are slow on a busy machine
});
