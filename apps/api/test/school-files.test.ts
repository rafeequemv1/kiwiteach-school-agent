import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { purgeSchoolFiles } from '../src/lib/school-files';
import { callWith, seed, sessionCookie, sessionFor } from './support';

/** Deleting a school removes its files from R2, and only its files. */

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
    // callWith waits for the work the route leaves running after its reply.
    const res = await callWith({}, `/api/schools/${target}/delete`, {
      method: 'POST',
      body: { slug },
      headers: { cookie: sessionCookie(await sessionFor(u.bOwner)) },
    });
    expect(res.status).toBe(200);
    for (const k of mine) expect(await env.FILES.head(k)).toBeNull();
    for (const k of theirs) expect(await env.FILES.head(k)).not.toBeNull();
  });

  it('empties a prefix with more files than one listing returns', async () => {
    const school = crypto.randomUUID();
    const prefix = `ai-files/${school}/`;
    await Promise.all(Array.from({ length: 1205 }, (_, i) => env.FILES.put(`${prefix}${i}`, 'x')));
    const deleted = await purgeSchoolFiles(env.FILES, {
      schoolId: school,
      keys: [],
      prefixes: [prefix],
    });
    expect(deleted).toBe(1205);
    expect(await keys(prefix)).toEqual([]);
  });
});
