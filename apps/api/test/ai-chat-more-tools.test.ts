import { env } from 'cloudflare:workers';
import { WRITE_TOOLS } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { FIXED_RULES } from '../src/ai/prompt';
import { TOOL_SPECS } from '../src/ai/tools';
import { approve, ask, proposeOnly, row } from './ai-agent-actions-support';
import { callAs, seed } from './support';

/**
 * The old School Agent's remaining tools in the chat: folders, copying a
 * test, its status, classes and question order, a printed test's OMR
 * results, tests by topic, chapter citations and "remember this". Writes
 * propose a card; nothing changes until the teacher approves it.
 */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const questions = Array.from({ length: 6 }, () => id());
const folderB = id();
let testId = '';
let testB = '';
let classA = '';
let classB = '';

const NEW_TOOLS = [
  'list_test_folders',
  'paper_results',
  'exams_by_topic',
  'cite_chapter',
  'create_test_folder',
  'move_tests_to_folder',
  'duplicate_class_test',
  'set_test_status',
  'assign_test_classes',
  'reorder_test_questions',
  'remember_note',
];

const order = async (test: string) =>
  (
    await env.DB.prepare(
      'select question_id from class_test_questions where test_id = ? order by position',
    )
      .bind(test)
      .all<{ question_id: string }>()
  ).results.map((r) => r.question_id);

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 90000000 where school_id in (?, ?)',
    ).bind(school, seed.schoolB),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, class_name, created_at, raw_text)
       values (?, 's', 'c', ?, 'Thermodynamics', 'Physics', 'Plus 1', '2026', ?)`,
    ).bind(
      chapter,
      kb,
      'Thermodynamics studies heat and work.\n\nThe first law says energy is conserved: heat added equals the change in internal energy plus work done.\n\nEntropy measures disorder and the second law says it never decreases in an isolated system.',
    ),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Heat question ${i + 1}`),
    ),
    env.DB.prepare(
      `insert into class_test_folders (id, school_id, name, created_by) values (?, ?, 'Beta folder', ?)`,
    ).bind(folderB, seed.schoolB, seed.users.bTeacher),
  ]);
  const made = await callAs<{ test: { id: string } }>(teacher, `/api/schools/${school}/tests`, {
    method: 'POST',
    body: { name: 'Heat paper', chapters: [{ chapterId: chapter, count: 4 }] },
  });
  testId = made.body.test.id;
  testB = (
    await callAs<{ test: { id: string } }>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/tests`,
      {
        method: 'POST',
        body: { name: 'Beta paper', chapters: [{ chapterId: chapter, count: 2 }] },
      },
    )
  ).body.test.id;
  classA = (
    await callAs<{ class: { id: string } }>(teacher, `/api/schools/${school}/classes`, {
      method: 'POST',
      body: { name: '11A' },
    })
  ).body.class.id;
  classB = (
    await callAs<{ class: { id: string } }>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/classes`,
      { method: 'POST', body: { name: 'Beta 11' } },
    )
  ).body.class.id;
});

describe('more chat tools', () => {
  it('offers every new tool, each write in the approval rule', () => {
    const offered = TOOL_SPECS.map((t) => t.name);
    for (const name of NEW_TOOLS) expect(offered).toContain(name);
    for (const tool of WRITE_TOOLS) {
      if (tool !== 'mcp_call') expect(FIXED_RULES.agent, tool).toContain(tool);
    }
  });

  it('creates a folder, lists it, and moves a test into it; never another school’s', async () => {
    const r = await proposeOnly(['create_test_folder', { name: 'Heat' }]);
    expect(r.card).toMatchObject({ tool: 'create_test_folder', name: 'Heat' });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    expect(await row(`select id from class_test_folders where name = 'Heat'`)).toBeNull();
    const ok = await approve(r.chatId, r.card.token);
    const folderId = (ok.body.result as { id: string }).id;
    expect(ok.body.result).toMatchObject({ kind: 'change', tool: 'create_test_folder' });

    const listed = await ask([['list_test_folders', {}]]);
    expect(listed.steps[0]).toMatchObject({ ok: true, count: 1 });

    const move = await proposeOnly(['move_tests_to_folder', { testIds: [testId], folderId }]);
    expect(move.card.change).toMatchObject({ folder: 'Heat', tests: ['Heat paper'] });
    expect((await approve(move.chatId, move.card.token)).body.result).toMatchObject({ count: 1 });
    expect(
      (await row<{ folder_id: string }>('select folder_id from class_tests where id = ?', testId))
        ?.folder_id,
    ).toBe(folderId);

    const bad = await ask([
      ['move_tests_to_folder', { testIds: [testId], folderId: folderB }],
      ['move_tests_to_folder', { testIds: [testB], folderId }],
      ['create_test_folder', { name: 'Sneak', parentId: folderB }],
    ]);
    expect(bad.steps.map((s) => [s.ok, s.error])).toEqual([
      [false, 'folder_not_found'],
      [false, 'test_not_found'],
      [false, 'folder_not_found'],
    ]);
    expect(bad.card).toBeUndefined();
  });

  it('duplicates a test as a draft copy, sets its status and classes', async () => {
    const dup = await proposeOnly(['duplicate_class_test', { testId }]);
    expect(dup.card.change).toMatchObject({ rename: 'Heat paper (copy)', folder: 'Heat' });
    expect([dup.outsider, dup.student]).toEqual([404, 403]);
    const made = await approve(dup.chatId, dup.card.token);
    const copyId = (made.body.result as { id: string }).id;
    expect(made.body.result).toMatchObject({ name: 'Heat paper (copy)', count: 4 });
    expect(await order(copyId)).toEqual(await order(testId));

    const status = await proposeOnly(['set_test_status', { testId: copyId, status: 'ready' }]);
    expect(status.card.change).toMatchObject({ status: 'ready' });
    await approve(status.chatId, status.card.token);
    expect(
      (await row<{ status: string }>('select status from class_tests where id = ?', copyId))
        ?.status,
    ).toBe('ready');

    const classes = await proposeOnly([
      'assign_test_classes',
      { testId: copyId, classIds: [classA] },
    ]);
    expect(classes.card.classes).toEqual(['11A']);
    await approve(classes.chatId, classes.card.token);
    expect(
      await row('select class_id from class_test_classes where test_id = ?', copyId),
    ).toMatchObject({ class_id: classA });

    const bad = await ask([
      ['assign_test_classes', { testId: copyId, classIds: [classB] }],
      ['duplicate_class_test', { testId: testB }],
      ['set_test_status', { testId: testB, status: 'done' }],
    ]);
    expect(bad.steps.map((s) => s.error)).toEqual([
      'class_not_found',
      'test_not_found',
      'test_not_found',
    ]);
  });

  it('swaps or reorders questions after approval', async () => {
    const before = await order(testId);
    const swap = await proposeOnly(['reorder_test_questions', { testId, swap: [1, 3] }]);
    expect(swap.card.change?.order).toEqual([3, 2, 1, 4]);
    expect(await order(testId)).toEqual(before);
    await approve(swap.chatId, swap.card.token);
    expect(await order(testId)).toEqual([before[2], before[1], before[0], before[3]]);

    const moved = await proposeOnly(['reorder_test_questions', { testId, order: [4] }]);
    expect(moved.card.change?.order).toEqual([4, 1, 2, 3]);
    const bad = await ask([['reorder_test_questions', { testId, swap: [1, 9] }]]);
    expect(bad.steps[0]).toMatchObject({ ok: false, error: 'invalid_input' });
  });

  it('reads a printed test’s OMR results, only for this school', async () => {
    await env.DB.batch(
      [
        ['7', 30, 8, 2],
        ['8', 12, 3, 5],
      ].map(([roll, score, correct, wrong]) =>
        env.DB.prepare(
          `insert into paper_results (id, test_id, school_id, roll_number, answers, source, score, max_score,
             correct_count, wrong_count, blank_count, multi_count, breakdown)
           values (?, ?, ?, ?, 'ABCD', 'manual', ?, 40, ?, ?, 0, 0, '{}')`,
        ).bind(id(), testId, school, roll, score, correct, wrong),
      ),
    );
    const r = await ask([
      ['paper_results', { testId }],
      ['paper_results', { testId: testB }],
    ]);
    expect(r.steps.map((s) => [s.ok, s.count, s.detail])).toEqual([
      [true, 2, 'Heat paper'],
      [false, null, null],
    ]);
  });

  it('finds tests by topic and cites a chapter', async () => {
    const r = await ask([
      ['exams_by_topic', { query: 'thermodynamics' }],
      ['exams_by_topic', { query: 'thermodynamics', classId: classB }],
      ['cite_chapter', { chapterId: chapter, query: 'entropy second law' }],
      ['cite_chapter', { chapterId: id(), query: 'entropy' }],
    ]);
    expect(r.steps[0]).toMatchObject({ ok: true, detail: 'thermodynamics' });
    // The original and its copy; never the other school's paper on the same chapter.
    expect(r.steps[0]?.count).toBe(2);
    expect(r.steps[1]).toMatchObject({ ok: true, count: 0 });
    expect(r.steps[2]).toMatchObject({ ok: true, detail: 'Thermodynamics' });
    expect(r.steps[2]?.count).toBeGreaterThan(0);
    expect(r.steps[3]).toMatchObject({ ok: false, error: 'chapter_not_found' });
  });

  it('remembers a note after approval, in the teacher’s own AI memory', async () => {
    const note = 'Teaches Plus 1 Physics; likes 30-question papers.';
    const r = await proposeOnly(['remember_note', { note }]);
    expect(r.card.change).toMatchObject({ note });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    expect(await row('select id from ai_memories where content = ?', note)).toBeNull();
    expect((await approve(r.chatId, r.card.token)).body.result).toMatchObject({
      tool: 'remember_note',
    });
    const mine = await callAs<{ memories: { content: string }[] }>(teacher, '/api/ai/memories');
    expect(mine.body.memories?.map((m) => m.content)).toContain(note);
    const again = await ask([['remember_note', { note }]]);
    expect(again.steps[0]).toMatchObject({ ok: false, error: 'memory_exists' });
  });
});
