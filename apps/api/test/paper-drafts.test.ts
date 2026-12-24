import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { call, callAs } from './support';
import { insertPyq } from './support-pyq';

/** JEE Advanced papers: kept private, with their own marks and answer types. */
const EXAM = 'jee-advanced';
const YEAR = 2010;
const ids: Record<string, string> = {};
const operator = crypto.randomUUID();
const student = crypto.randomUUID();

async function shape(id: string, set: Record<string, string>) {
  const names = Object.keys(set);
  await env.DB.prepare(
    `update questions set ${names.map((n) => `${n} = ?`).join(', ')} where id = ?`,
  )
    .bind(...Object.values(set), id)
    .run();
}

type Row = {
  id: string;
  scoring?: { kind: string; full: number; keys?: number[][]; rows?: number[][][] };
  table?: { head: string[]; after?: string };
  explanation_figure?: { url: string; note?: string };
};

beforeAll(async () => {
  for (const id of [operator, student]) {
    await env.DB.prepare('insert into users (id, email) values (?, ?)')
      .bind(id, `${id}@example.test`)
      .run();
  }
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
  for (const [i, name] of ['multi', 'number', 'grid', 'plain'].entries()) {
    ids[name] = await insertPyq({
      exam: EXAM,
      year: YEAR,
      number: i + 1,
      stem: name,
      paperStatus: 'draft',
      status: i === 0 ? 'draft' : 'verified',
    });
  }
  await shape(ids.multi ?? '', {
    question_type: 'mcq_multi',
    answer: '{"accepted":[[0,2]]}',
    meta: JSON.stringify({
      scoring: { full: 4, wrong: -2, per_option: true },
      explanation_figure: { image: 'pyq-images/x/e.svg', note: 'Forces' },
    }),
  });
  await shape(ids.number ?? '', {
    question_type: 'numeric',
    options: '[]',
    answer: '{"ranges":[[3.9,4.1]]}',
    meta: '{"scoring":{"full":4,"wrong":0}}',
  });
  await shape(ids.grid ?? '', {
    question_type: 'match',
    options: '[]',
    answer: '{"rows":[[[0,1]],[[2]]]}',
    match_columns:
      '{"head":["Column I","Column II"],"rows":[["(A) a","(P) b"]],"after":"Which is right?"}',
    meta: '{"scoring":{"full":8,"wrong":0,"columns":["P","Q","R"],"rows":["A","B"]}}',
  });
});

describe('private past papers', () => {
  it('stay hidden from visitors and from signed-in people', async () => {
    const preview = await call(`/api/public/pyq/years/${YEAR}/preview?exam=${EXAM}`);
    expect(await preview.json()).toEqual([]);
    const counts = await call(`/api/public/pyq/year-counts?exam=${EXAM}`);
    expect(await counts.json()).toEqual([]);
    const whole = await callAs(student, `/api/content/pyq/years/${YEAR}?exam=${EXAM}`);
    expect(whole.body).toEqual([]);
    for (const path of ['', `/${EXAM}/${YEAR}`]) {
      expect((await call(`/api/admin/paper-drafts${path}`)).status).toBe(401);
      expect((await callAs(student, `/api/admin/paper-drafts${path}`)).status).toBe(403);
    }
  });

  it('open for operators with their own marks, tables and diagrams', async () => {
    const list = await callAs<{ papers: { exam: string; year: number; questions: number }[] }>(
      operator,
      '/api/admin/paper-drafts',
    );
    expect(list.body.papers).toContainEqual(
      expect.objectContaining({ exam: EXAM, year: YEAR, questions: 4 }),
    );
    const { body: rows } = await callAs<Row[]>(operator, `/api/admin/paper-drafts/${EXAM}/${YEAR}`);
    expect(rows.map((r) => r.id)).toEqual([ids.multi, ids.number, ids.grid, ids.plain]);
    expect(rows[0]?.scoring).toMatchObject({ kind: 'multi', full: 4, keys: [[0, 2]] });
    expect(rows[0]?.explanation_figure).toEqual({
      url: '/files/pyq-images/x/e.svg',
      note: 'Forces',
    });
    expect(rows[1]?.scoring).toMatchObject({ kind: 'number', ranges: [[3.9, 4.1]] });
    expect(rows[2]?.scoring?.rows).toEqual([[[0, 1]], [[2]]]);
    expect(rows[2]?.table?.head).toEqual(['Column I', 'Column II']);
    expect(rows[2]?.table?.after).toBe('Which is right?');
    expect(rows[3]?.scoring).toBeUndefined();
  });
});
