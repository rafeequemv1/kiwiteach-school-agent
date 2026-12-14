import { env } from 'cloudflare:workers';
import type { BankMapNode, BankMapResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBankMap } from '../src/lib/bank-map';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** The question-bank mind map: teachers see their school's banks, operators every collection. */

type MapJson = BankMapResponse & ErrorJson;
const id = () => crypto.randomUUID();
const kb = { granted: id(), hidden: id() };
const ch = { motion: id(), heat: id(), cells: id(), secret: id() };
const operator = id();
const reviewer = id();

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(reviewer);
  const kbRow = env.DB.prepare(
    `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, ?, '2026', 0)`,
  );
  const chapterRow = env.DB.prepare(
    `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, chapter_number, created_at)
     values (?, 's', 'c', ?, ?, ?, ?, ?, '2026')`,
  );
  const q = (chapterId: string, difficulty: string | null, topic: string | null, retired = false) =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
         topic_tag, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
         figure_high_density, concept_index, stem_image_urls, figure_layout, tags, retired_at)
       values (?, ?, 'Q', '["a","b"]', 0, ?, ?, '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1,
         '{}', 'auto', '[]', ?)`,
    ).bind(id(), chapterId, difficulty, topic, retired ? 1 : null);
  await env.DB.batch([
    env.DB.prepare(
      "insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')",
    ).bind(operator, reviewer),
    kbRow.bind(kb.granted, 'AAA Map set'),
    kbRow.bind(kb.hidden, 'AAB Hidden set'),
    chapterRow.bind(ch.motion, kb.granted, 'Motion', 'Class 11', 'Physics', 2),
    chapterRow.bind(ch.heat, kb.granted, 'Heat', 'Class 11', 'Physics', 1),
    chapterRow.bind(ch.cells, kb.granted, 'Cells', 'Class 11', 'Biology', 1),
    chapterRow.bind(ch.secret, kb.hidden, 'Secret', 'Class 12', 'Physics', 1),
    q(ch.motion, 'Easy', 'Speed'),
    q(ch.motion, 'Hard', 'Speed'),
    q(ch.motion, 'Medium', 'Velocity'),
    q(ch.motion, null, null),
    q(ch.motion, 'Easy', 'Speed', true),
    q(ch.heat, 'Easy', null),
    q(ch.secret, 'Easy', null),
    env.DB.prepare('insert into question_bank_grants (school_id, kb_id) values (?, ?)').bind(
      seed.schoolA,
      kb.granted,
    ),
  ]);
});

const find = (n: BankMapNode | null | undefined, label: string): BankMapNode | undefined => {
  if (!n) return undefined;
  if (n.label === label) return n;
  for (const c of n.children) {
    const hit = find(c, label);
    if (hit) return hit;
  }
  return undefined;
};

describe('bank map tree', () => {
  it('groups by subject, class, chapter and topic, with counts and mix', () => {
    const tree = buildBankMap({ id: 'k', name: 'Set' }, [
      {
        chapterId: 'c1',
        chapterName: 'B',
        chapterNumber: 2,
        subjectName: 'Physics',
        className: 'XI',
        topic: 't',
        difficulty: 'Easy',
        n: 2,
      },
      {
        chapterId: 'c2',
        chapterName: 'A',
        chapterNumber: 1,
        subjectName: 'Physics',
        className: 'XI',
        topic: null,
        difficulty: 'Hard',
        n: 1,
      },
      {
        chapterId: 'c3',
        chapterName: 'Z',
        chapterNumber: null,
        subjectName: null,
        className: null,
        topic: null,
        difficulty: null,
        n: 0,
      },
    ]);
    expect(tree.count).toBe(3);
    expect(tree.mix).toEqual({ easy: 2, medium: 0, hard: 1, other: 0 });
    expect(tree.children.map((s) => s.label)).toEqual(['Physics', '']);
    const xi = tree.children[0]?.children[0];
    expect(xi?.children.map((c) => c.label)).toEqual(['A', 'B']);
    // Topics only where a chapter has tagged questions.
    expect(xi?.children[0]?.children).toEqual([]);
    expect(xi?.children[1]?.children[0]).toMatchObject({ kind: 'topic', label: 't', count: 2 });
  });
});

describe('GET bank map', () => {
  const path = (schoolId: string, query = '') =>
    `/api/schools/${schoolId}/question-bank/map${query}`;

  it('shows a teacher the school’s collection, without retired questions', async () => {
    const res = await callAs<MapJson>(
      seed.users.aTeacher,
      path(seed.schoolA, `?collectionId=${kb.granted}`),
    );
    expect(res.status).toBe(200);
    expect(res.body.collections.map((c) => c.id)).toContain(kb.granted);
    expect(res.body.collections.map((c) => c.id)).not.toContain(kb.hidden);
    const tree = res.body.tree;
    expect(tree).toMatchObject({ kind: 'collection', count: 5 });
    const motion = find(tree, 'Motion');
    expect(motion).toMatchObject({ kind: 'chapter', chapterId: ch.motion, count: 4 });
    expect(motion?.mix).toEqual({ easy: 1, medium: 1, hard: 1, other: 1 });
    expect(find(motion, 'Speed')?.count).toBe(2);
    expect(find(tree, 'Physics')?.children[0]?.children.map((c) => c.label)).toEqual([
      'Heat',
      'Motion',
    ]);
  });

  it('refuses a collection the school may not use, other schools and students', async () => {
    const hidden = await callAs<MapJson>(
      seed.users.aTeacher,
      path(seed.schoolA, `?collectionId=${kb.hidden}`),
    );
    expect(hidden.status).toBe(404);
    expect((await callAs(seed.users.bTeacher, path(seed.schoolA))).status).toBe(404);
    expect((await callAs(seed.users.aStudent, path(seed.schoolA))).status).toBe(403);
  });

  it('shows staff every collection, and no one else', async () => {
    for (const actor of [operator, reviewer]) {
      const res = await callAs<MapJson>(actor, `/api/admin/question-map?collectionId=${kb.hidden}`);
      expect(res.status).toBe(200);
      expect(find(res.body.tree, 'Secret')?.count).toBe(1);
    }
    expect((await callAs(seed.users.aOwner, '/api/admin/question-map')).status).toBe(403);
    expect((await callAs(operator, `/api/admin/question-map?collectionId=${id()}`)).status).toBe(
      404,
    );
  });
});
