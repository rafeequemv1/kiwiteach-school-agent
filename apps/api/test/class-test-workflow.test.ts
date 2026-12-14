import { env } from 'cloudflare:workers';
import type {
  BankUsageResponse,
  BlueprintResponse,
  BlueprintsResponse,
  ChapterTopicsResponse,
  ClassTestResponse,
  ClassTestsResponse,
  ExpandBlueprintResponse,
  FolderResponse,
  TestFoldersResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type One = z.infer<typeof ClassTestResponse> & ErrorJson;
type List = z.infer<typeof ClassTestsResponse> & ErrorJson;
type Folder = z.infer<typeof FolderResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const physics = id();
const chemistry = id();
const classId = id();
const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const tests = `/api/schools/${school}/tests`;
const folders = `/api/schools/${school}/test-folders`;

// Twelve Physics questions: [difficulty, type, has figure, topic].
const SPEC: [string, string, boolean, string][] = [
  ['Easy', 'mcq', false, 'Speed'],
  ['Easy', 'mcq', false, 'Speed'],
  ['Easy', 'assertion_reason', false, 'Speed'],
  ['Easy', 'mcq', true, 'Velocity'],
  ['Medium', 'mcq', false, 'Velocity'],
  ['Medium', 'match', false, 'Velocity'],
  ['Medium', 'statement_based', true, 'Velocity'],
  ['Medium', 'mcq', false, 'Speed'],
  ['Hard', 'mcq', false, 'Speed'],
  ['Hard', 'assertion_reason', true, 'Velocity'],
  ['Hard', 'mcq', false, 'Velocity'],
  ['Hard', 'match', false, 'Speed'],
];
const physicsQs = SPEC.map(() => id());
const chemistryQs = Array.from({ length: 4 }, () => id());

const insertQuestion = (
  q: string,
  chapter: string,
  [difficulty, type, figure, topic]: [string, string, boolean, string],
) =>
  env.DB.prepare(
    `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
       question_type, figure_url, topic_tag, created_at, source, option_image_urls, visual_type,
       sample_key, student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
     values (?, ?, ?, '["a","b","c","d"]', 0, ?, ?, ?, ?, '2026', 'test', '{}', 'none', 0.5, 'regular',
       0, 1, '{}', 'auto', '[]')`,
  ).bind(q, chapter, `Q ${q.slice(0, 6)}`, difficulty, type, figure ? 'fig.png' : null, topic);

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Workflow set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, subject_name, class_id, class_name, kb_id, name, chapter_number, created_at)
       values (?, 's1', 'Physics', 'c', 'Class 11', ?, 'Kinematics', 1, '2026'),
              (?, 's2', 'Chemistry', 'c', 'Class 11', ?, 'Mole concept', 1, '2026')`,
    ).bind(physics, kb, chemistry, kb),
    ...physicsQs.map((q, i) => insertQuestion(q, physics, SPEC[i] ?? ['Easy', 'mcq', false, ''])),
    ...chemistryQs.map((q) => insertQuestion(q, chemistry, ['Easy', 'mcq', false, 'Moles'])),
    env.DB.prepare(
      `insert into school_classes (id, school_id, name, join_code) values (?, ?, '11 A', ?)`,
    ).bind(classId, school, `WF${id().slice(0, 8)}`),
    env.DB.prepare(
      `insert or ignore into platform_roles (user_id, role) values (?, 'operator')`,
    ).bind(seed.users.outsider),
  ]);
});

const create = (body: unknown) => callAs<One>(teacher, tests, { method: 'POST', body });

describe('folders', () => {
  it('creates, nests, renames and deletes folders; deleting moves tests out', async () => {
    const top = await callAs<Folder>(teacher, folders, {
      method: 'POST',
      body: { name: 'Term 1' },
    });
    expect(top.status).toBe(201);
    const inner = await callAs<Folder>(teacher, folders, {
      method: 'POST',
      body: { name: 'Physics', parentId: top.body.folder.id },
    });
    expect(inner.body.folder.parentId).toBe(top.body.folder.id);
    const third = await callAs<Folder>(teacher, folders, {
      method: 'POST',
      body: { name: 'Week 1', parentId: inner.body.folder.id },
    });
    expect(third.status).toBe(201);
    const tooDeep = await callAs<Folder>(teacher, folders, {
      method: 'POST',
      body: { name: 'Day 1', parentId: third.body.folder.id },
    });
    expect(tooDeep.body.error.code).toBe('folder_too_deep');

    const renamed = await callAs<Folder>(teacher, `${folders}/${inner.body.folder.id}`, {
      method: 'PATCH',
      body: { name: 'Physics tests' },
    });
    expect(renamed.body.folder.name).toBe('Physics tests');

    const made = await create({
      name: 'Filed',
      chapters: [{ chapterId: chemistry, count: 1 }],
      folderId: inner.body.folder.id,
    });
    expect(made.body.test.folderId).toBe(inner.body.folder.id);
    await callAs(teacher, `${folders}/${top.body.folder.id}`, { method: 'DELETE' });
    const list = await callAs<z.infer<typeof TestFoldersResponse>>(teacher, folders);
    expect(list.body.folders.map((f) => f.name)).not.toContain('Physics tests');
    const after = await callAs<One>(teacher, `${tests}/${made.body.test.id}`);
    expect(after.body.test.folderId).toBeNull();
  });

  it('keeps folders inside their school', async () => {
    const mine = await callAs<Folder>(teacher, folders, { method: 'POST', body: { name: 'Mine' } });
    const path = `${folders}/${mine.body.folder.id}`;
    const outsider = await callAs(seed.users.bTeacher, path, {
      method: 'PATCH',
      body: { name: 'x' },
    });
    expect(outsider.status).toBe(404);
    const otherSchool = await callAs(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/test-folders/${mine.body.folder.id}`,
      { method: 'DELETE' },
    );
    expect(otherSchool.status).toBe(404);
    expect((await callAs(seed.users.aStudent, folders)).status).toBe(403);
    // A test of school B cannot be filed in school A's folder.
    const bTest = await callAs<One>(seed.users.bTeacher, `/api/schools/${seed.schoolB}/tests`, {
      method: 'POST',
      body: { name: 'B', chapters: [{ chapterId: chemistry, count: 1 }] },
    });
    const move = await callAs<ErrorJson>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/tests-move`,
      {
        method: 'POST',
        body: { testIds: [bTest.body.test.id], folderId: mine.body.folder.id },
      },
    );
    expect(move.status).toBe(404);
  });
});

describe('test details', () => {
  it('sets status, date and classes, moves in bulk and duplicates', async () => {
    const a = await create({ name: 'A', chapters: [{ chapterId: chemistry, count: 1 }] });
    const b = await create({
      name: 'B',
      chapters: [{ chapterId: chemistry, count: 2 }],
      scheduledOn: '2026-12-20',
      classIds: [classId],
    });
    expect(a.body.test.status).toBe('ready');
    expect(b.body.test.status).toBe('scheduled');
    expect(b.body.test.classIds).toEqual([classId]);

    const patched = await callAs<One>(teacher, `${tests}/${a.body.test.id}`, {
      method: 'PATCH',
      body: { status: 'done', scheduledOn: '2026-11-02', classIds: [classId] },
    });
    expect(patched.body.test).toMatchObject({
      status: 'done',
      scheduledOn: '2026-11-02',
      classIds: [classId],
    });
    const badClass = await callAs<One>(teacher, `${tests}/${a.body.test.id}`, {
      method: 'PATCH',
      body: { classIds: [id()] },
    });
    expect(badClass.body.error.code).toBe('class_not_found');

    const folder = await callAs<Folder>(teacher, folders, {
      method: 'POST',
      body: { name: 'Bulk' },
    });
    const moved = await callAs(teacher, `/api/schools/${school}/tests-move`, {
      method: 'POST',
      body: { testIds: [a.body.test.id, b.body.test.id], folderId: folder.body.folder.id },
    });
    expect(moved.status).toBe(200);
    const list = await callAs<List>(teacher, tests);
    const inFolder = list.body.tests.filter((t) => t.folderId === folder.body.folder.id);
    expect(inFolder.map((t) => t.name).sort()).toEqual(['A', 'B']);

    const copy = await callAs<One>(teacher, `${tests}/${b.body.test.id}/duplicate`, {
      method: 'POST',
    });
    expect(copy.status).toBe(201);
    expect(copy.body.test).toMatchObject({
      name: 'B (copy)',
      status: 'draft',
      scheduledOn: null,
      folderId: folder.body.folder.id,
      classIds: [classId],
    });
    expect(copy.body.test.questions.map((q) => q.id)).toEqual(
      b.body.test.questions.map((q) => q.id),
    );
  });
});

describe('richer picks and paper edits', () => {
  it('meets difficulty, style and figure mixes and topic picks', async () => {
    const res = await create({
      name: 'Mixed',
      chapters: [
        {
          chapterId: physics,
          count: 6,
          difficultyMix: { Easy: 2, Hard: 3 },
          styleMix: { matching: 2 },
          figureCount: 1,
        },
      ],
    });
    const qs = res.body.test.questions;
    expect(qs).toHaveLength(6);
    expect(qs.filter((q) => q.difficulty === 'Easy')).toHaveLength(2);
    expect(qs.filter((q) => q.difficulty === 'Hard')).toHaveLength(3);
    expect(qs.filter((q) => q.kind === 'matching')).toHaveLength(2);
    expect(qs.filter((q) => q.figureUrl !== null)).toHaveLength(1);

    const topic = await create({
      name: 'Speed only',
      chapters: [{ chapterId: physics, count: 3, topics: ['Speed'] }],
    });
    expect(topic.body.test.questions.every((q) => q.topicTag === 'Speed')).toBe(true);

    const topics = await callAs<z.infer<typeof ChapterTopicsResponse>>(
      teacher,
      `/api/schools/${school}/question-bank/chapters/${physics}/topics`,
    );
    expect(topics.body.topics.map((t) => [t.topic, t.count])).toEqual([
      ['Speed', 6],
      ['Velocity', 6],
    ]);
  });

  it('takes hand-picked questions first, and refuses ones outside the bank', async () => {
    const picked = [physicsQs[11], physicsQs[0]];
    const res = await create({
      name: 'Manual',
      questionIds: picked,
      chapters: [{ chapterId: chemistry, count: 1 }],
    });
    expect(res.body.test.questions.slice(0, 2).map((q) => q.id)).toEqual(picked);
    const bad = await create({ name: 'Bad', questionIds: [id()] });
    expect(bad.body.error.code).toBe('question_not_found');
  });

  it('replaces by difficulty and style, reorders and restores (undo)', async () => {
    const made = await create({ name: 'Edit', questionIds: [physicsQs[0], physicsQs[4]] });
    const path = `${tests}/${made.body.test.id}`;
    const hard = await callAs<One>(
      teacher,
      `${path}/questions/${physicsQs[0]}/replace?difficulty=Hard&kind=matching`,
      { method: 'POST' },
    );
    expect(hard.status).toBe(200);
    expect(hard.body.test.questions[0]).toMatchObject({ difficulty: 'Hard', kind: 'matching' });

    const before = hard.body.test.questions.map((q) => q.id);
    const reordered = await callAs<One>(teacher, `${path}/questions`, {
      method: 'POST',
      body: { questionIds: [...before].reverse() },
    });
    expect(reordered.body.test.questions.map((q) => q.id)).toEqual([...before].reverse());
    // Undo the replace: the old question comes back in its place.
    const undone = await callAs<One>(teacher, `${path}/questions`, {
      method: 'POST',
      body: { questionIds: [physicsQs[0], physicsQs[4]] },
    });
    expect(undone.body.test.questions.map((q) => q.id)).toEqual([physicsQs[0], physicsQs[4]]);
    const outsider = await callAs(seed.users.bTeacher, `${path}/questions`, {
      method: 'POST',
      body: { questionIds: [] },
    });
    expect(outsider.status).toBe(404);
  });
});

describe('bank usage', () => {
  it('counts available, used and remaining per chapter and per class', async () => {
    type Usage = z.infer<typeof BankUsageResponse> & ErrorJson;
    const usage = await callAs<Usage>(teacher, `/api/schools/${school}/question-bank/usage`);
    const chem = usage.body.chapters.find((c) => c.id === chemistry);
    expect(chem?.available).toBe(4);
    expect(chem?.used).toBeGreaterThan(0);
    expect((chem?.used ?? 0) + (chem?.remaining ?? 0)).toBe(4);
    const set = usage.body.collections.find((c) => c.id === kb);
    expect(set?.available).toBe(16);

    const forClass = await callAs<Usage>(
      teacher,
      `/api/schools/${school}/question-bank/usage?classId=${classId}`,
    );
    const chemForClass = forClass.body.chapters.find((c) => c.id === chemistry);
    expect(chemForClass?.used).toBeLessThanOrEqual(chem?.used ?? 0);
    expect(chemForClass?.used).toBeGreaterThan(0);
    expect(
      (await callAs(seed.users.aStudent, `/api/schools/${school}/question-bank/usage`)).status,
    ).toBe(403);
  });
});

describe('blueprints', () => {
  const admin = '/api/admin/blueprints';
  const spec = {
    subjects: [
      { subject: 'Physics', count: 5 },
      { subject: 'Chemistry', count: 2 },
      { subject: 'Zoology', count: 3 },
    ],
    difficulty: { Easy: 50, Hard: 50 },
  };

  it('lists the seeded blueprints to teachers', async () => {
    const list = await callAs<z.infer<typeof BlueprintsResponse>>(teacher, '/api/blueprints');
    expect(list.body.blueprints.map((b) => b.name)).toContain('NEET (UG) full paper');
    expect(list.body.blueprints.find((b) => b.name.startsWith('NEET'))?.totalQuestions).toBe(180);
  });

  it('lets only operators manage blueprints, and expands one for a collection', async () => {
    const body = { name: 'Mini', description: null, spec };
    expect((await callAs(teacher, admin, { method: 'POST', body })).status).toBe(403);
    const made = await callAs<z.infer<typeof BlueprintResponse>>(seed.users.outsider, admin, {
      method: 'POST',
      body,
    });
    expect(made.status).toBe(201);
    const blueprintId = made.body.blueprint.id;
    const expanded = await callAs<z.infer<typeof ExpandBlueprintResponse>>(
      teacher,
      `/api/schools/${school}/blueprints/${blueprintId}/expand`,
      { method: 'POST', body: { collectionId: kb } },
    );
    expect(expanded.body.picks.map((p) => [p.chapterId, p.count])).toEqual([
      [physics, 5],
      [chemistry, 2],
    ]);
    expect(expanded.body.missingSubjects).toEqual(['Zoology']);
    const outside = await callAs(
      seed.users.bTeacher,
      `/api/schools/${school}/blueprints/${blueprintId}/expand`,
      { method: 'POST', body: { collectionId: kb } },
    );
    expect(outside.status).toBe(404);

    const edited = await callAs<z.infer<typeof BlueprintResponse>>(
      seed.users.outsider,
      `${admin}/${blueprintId}`,
      { method: 'PATCH', body: { ...body, name: 'Mini 2' } },
    );
    expect(edited.body.blueprint.name).toBe('Mini 2');
    expect(
      (await callAs(seed.users.outsider, `${admin}/${blueprintId}`, { method: 'DELETE' })).status,
    ).toBe(200);
  });
});
