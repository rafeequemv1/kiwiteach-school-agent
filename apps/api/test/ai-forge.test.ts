import { runDurableObjectAlarm } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { type QuestionDraftResponse, type SlideFigure, stemHash } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { approve, ask, row } from './ai-agent-actions-support';
import { callAs, type ErrorJson, seed } from './support';

/**
 * New questions the AI writes from chapters' text (forge/): the cost check,
 * the draft written in the JobRunner Durable Object, adding it to a test,
 * the chat tool with its approval, and chapter figures for slides.
 */

type Draft = z.infer<typeof QuestionDraftResponse>['draft'];
const A = seed.schoolA;
const teacher = seed.users.aTeacher;
const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const empty = id();
const TEXT =
  'Light bends when it passes from one medium to another. This is refraction. Violet light bends the most in a glass prism, red the least. A convex lens forms a real image when the object is beyond its focus.';

/** Runs the draft's Durable Object alarms until its run stops. */
async function drain(draftId: string, max = 100) {
  const stub = env.JOB_RUNNER.getByName(`forge:${draftId}`);
  for (let i = 0; i < max; i++) {
    const state = await stub.status();
    if (state && state.status !== 'running') return state;
    if (!(await runDurableObjectAlarm(stub))) await new Promise((r) => setTimeout(r, 20));
  }
  return stub.status();
}

const spec = (more: Record<string, unknown> = {}) => ({
  chapterIds: [chapter],
  count: 3,
  ...more,
});

async function startDraft(userId = teacher) {
  const res = await callAs<{ draft: { id: string; status: string } } & ErrorJson>(
    userId,
    `/api/schools/${A}/ai/forge`,
    { method: 'POST', body: spec() },
  );
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const state = await drain(res.body.draft.id);
  expect(state?.status).toBe('done');
  return res.body.draft.id;
}

/** Removes the AI-written questions saved so far, so the fake model's questions are new again. */
const clearOwn = () =>
  env.DB.prepare("delete from school_questions where school_id = ? and source = 'ai_chapter'")
    .bind(A)
    .run();

const getDraft = (draftId: string, userId = teacher) =>
  callAs<{ draft: Draft }>(userId, `/api/schools/${A}/ai/drafts/${draftId}`);

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?',
    ).bind(A),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Forge set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, subject_name, name, created_at, raw_text, figures_metadata)
       values (?1, 's', 'c', ?3, 'Physics', 'Refraction', '2026', ?4, ?5),
              (?2, 's', 'c', ?3, 'Physics', 'Empty chapter', '2026', null, null)`,
    ).bind(
      chapter,
      empty,
      kb,
      TEXT,
      JSON.stringify([
        { url: '/files/chapters/k/fig1.png', caption: 'A prism' },
        { path: 'k/fig2.jpg' },
        'https://evil.example/x.png',
        { url: '/files/private/secret.png' },
      ]),
    ),
    ...[
      // The fake model's second question is already in the bank: it is skipped.
      'Which colour of light bends the most in a glass prism?',
      'What is refraction?',
      'Where must an object be for a real image?',
    ].map((text, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags, stem_hash, figure_url)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026-01-01', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]', ?, ?)`,
      ).bind(
        id(),
        chapter,
        text,
        stemHash(text),
        i === 0 ? '/files/question-figures/q1.png' : null,
      ),
    ),
  ]);
});

describe('generate with AI: cost check', () => {
  it('shows the chapters, the cost and the allowance', async () => {
    const res = await callAs<{
      chapters: { id: string; bankCount: number; hasText: boolean }[];
      estimateMicros: number;
      allowance: { limitMicros: number } | null;
    }>(teacher, `/api/schools/${A}/ai/forge/estimate`, {
      method: 'POST',
      body: spec({ chapterIds: [chapter, empty] }),
    });
    expect(res.status).toBe(200);
    expect(res.body.chapters).toEqual([
      expect.objectContaining({ id: chapter, bankCount: 3, hasText: true }),
      expect.objectContaining({ id: empty, bankCount: 0, hasText: false }),
    ]);
    expect(res.body.estimateMicros).toBeGreaterThan(0);
    expect(res.body.allowance?.limitMicros).toBe(50_000_000);
  });

  it('refuses outsiders, students, unknown chapters and bad input', async () => {
    const path = `/api/schools/${A}/ai/forge/estimate`;
    const body = spec();
    expect((await callAs(seed.users.bTeacher, path, { method: 'POST', body })).status).toBe(404);
    expect((await callAs(seed.users.aStudent, path, { method: 'POST', body })).status).toBe(403);
    const unknown = await callAs<ErrorJson>(teacher, path, {
      method: 'POST',
      body: spec({ chapterIds: [id()] }),
    });
    expect(unknown.status).toBe(404);
    const tooMany = await callAs(teacher, path, { method: 'POST', body: spec({ count: 31 }) });
    expect(tooMany.status).toBe(400);
  });
});

describe('generate with AI: drafts', () => {
  it('writes the draft in the background, skipping questions the bank has', async () => {
    const before = await row<{ n: number }>(
      "select count(*) as n from ai_usage where school_id = ? and task = 'forge_questions'",
      A,
    );
    const draftId = await startDraft();
    const draft = await getDraft(draftId);
    expect(draft.status).toBe(200);
    expect(draft.body.draft).toMatchObject({ kind: 'chapters', status: 'ready', target: 3 });
    const stems = draft.body.draft.questions.map((q) => q.text);
    expect(stems).toHaveLength(2);
    expect(stems.some((s) => s.includes('glass prism'))).toBe(false);
    expect(draft.body.draft.questions.every((q) => q.chapterId === chapter)).toBe(true);
    const after = await row<{ n: number }>(
      "select count(*) as n from ai_usage where school_id = ? and task = 'forge_questions'",
      A,
    );
    expect((after?.n ?? 0) - (before?.n ?? 0)).toBeGreaterThan(0);
    // Private to the teacher who asked for it.
    expect((await getDraft(draftId, seed.users.aOwner)).status).toBe(404);
    expect((await getDraft(draftId, seed.users.bTeacher)).status).toBe(404);
  });

  it('refuses chapters without text, outsiders and students', async () => {
    const path = `/api/schools/${A}/ai/forge`;
    const none = await callAs<ErrorJson>(teacher, path, {
      method: 'POST',
      body: spec({ chapterIds: [empty] }),
    });
    expect(none.status).toBe(409);
    expect(none.body.error.code).toBe('chapter_no_text');
    expect((await callAs(seed.users.bTeacher, path, { method: 'POST', body: spec() })).status).toBe(
      404,
    );
    expect((await callAs(seed.users.aStudent, path, { method: 'POST', body: spec() })).status).toBe(
      403,
    );
  });

  it('adds a finished draft to a test as AI-written own questions, once', async () => {
    const draftId = await startDraft();
    const made = await callAs<{ test: { id: string; questionCount: number } }>(
      teacher,
      `/api/schools/${A}/tests`,
      {
        method: 'POST',
        body: { name: 'Refraction mix', chapters: [{ chapterId: chapter, count: 2 }] },
      },
    );
    expect(made.status).toBe(201);
    const testId = made.body.test.id;
    const path = `/api/schools/${A}/ai/forge/${draftId}/attach`;
    expect(
      (await callAs(seed.users.bTeacher, path, { method: 'POST', body: { testId } })).status,
    ).toBe(404);
    expect(
      (await callAs(seed.users.aStudent, path, { method: 'POST', body: { testId } })).status,
    ).toBe(403);
    const added = await callAs<{ added: number }>(teacher, path, {
      method: 'POST',
      body: { testId },
    });
    expect(added.status).toBe(200);
    expect(added.body.added).toBe(2);
    const test = await callAs<{ test: { questions: { chapterName: string }[] } }>(
      teacher,
      `/api/schools/${A}/tests/${testId}`,
    );
    expect(test.body.test.questions).toHaveLength(4);
    expect(test.body.test.questions.at(-1)?.chapterName).toBe('Refraction');
    const own = await row<{ n: number }>(
      "select count(*) as n from school_questions where school_id = ? and source = 'ai_chapter' and chapter_id = ? and stem_hash is not null",
      A,
      chapter,
    );
    expect(own?.n).toBeGreaterThanOrEqual(2);
    // Used up.
    expect((await callAs(teacher, path, { method: 'POST', body: { testId } })).status).toBe(404);
  });

  it('skips questions the school already has, and makes a test of a draft alone', async () => {
    // The fake model always writes the same questions, now all saved by the test above.
    const dupes = await startDraft();
    expect((await getDraft(dupes)).body.draft).toMatchObject({ status: 'failed', questions: [] });
    await clearOwn();
    const draftId = await startDraft();
    const res = await callAs<{ testId: string; added: number }>(
      teacher,
      `/api/schools/${A}/ai/forge/${draftId}/attach`,
      { method: 'POST', body: { name: 'AI only' } },
    );
    expect(res.status).toBe(201);
    expect(res.body.added).toBe(2);
    const test = await callAs<{ test: { name: string; questionCount: number } }>(
      teacher,
      `/api/schools/${A}/tests/${res.body.testId}`,
    );
    expect(test.body.test).toMatchObject({ name: 'AI only', questionCount: 2 });
  });
});

describe('generate with AI in the chat', () => {
  it('drafts from a chapter with bank questions mixed in, saved only after approval', async () => {
    await clearOwn();
    const res = await ask([
      ['draft_questions_from_chapters', { chapterIds: [chapter], count: 3, bankCount: 1 }],
      ['save_questions_as_test', { draftId: '$draft' }],
    ]);
    expect(res.status).toBe(200);
    expect(res.steps.map((s) => [s.name, s.ok])).toEqual([
      ['draft_questions_from_chapters', true],
      ['save_questions_as_test', true],
    ]);
    const card = res.card;
    expect(card?.tool).toBe('save_questions_as_test');
    // Short of what was asked after the first chunk: the rest goes on in the background.
    await drain(card?.draftId ?? '');
    const draft = await getDraft(card?.draftId ?? '');
    expect(draft.body.draft.status).toBe('ready');
    expect(draft.body.draft.questions.filter((q) => q.bankQuestionId)).toHaveLength(1);
    expect((await approve(res.chatId, card?.token ?? '', seed.users.bTeacher)).status).toBe(404);
    const made = await approve(res.chatId, card?.token ?? '');
    expect(made.status, JSON.stringify(made.body)).toBe(200);
    if (made.body.result.kind !== 'class_test') throw new Error('not a test');
    const testId = made.body.result.testId;
    expect(made.body.result.questionCount).toBe(draft.body.draft.questions.length);
    const bankRows = await row<{ n: number }>(
      'select count(*) as n from class_test_questions where test_id = ?',
      testId,
    );
    expect(bankRows?.n).toBe(1);
  });
});

describe('chapter figures for slides', () => {
  it('lists the chapter’s figures and its questions’ figures, served by the app only', async () => {
    const path = `/api/schools/${A}/chapters/${chapter}/slide-figures`;
    const res = await callAs<{ figures: SlideFigure[] }>(teacher, path);
    expect(res.status).toBe(200);
    expect(res.body.figures).toEqual([
      { url: '/files/chapters/k/fig1.png', caption: 'A prism', source: 'chapter' },
      { url: '/files/chapters/k/fig2.jpg', caption: 'Figure 2', source: 'chapter' },
      { url: '/files/question-figures/q1.png', caption: '', source: 'question' },
    ]);
    expect((await callAs(seed.users.bTeacher, path)).status).toBe(404);
    expect((await callAs(seed.users.aStudent, path)).status).toBe(403);
    const unknown = `/api/schools/${A}/chapters/${id()}/slide-figures`;
    expect((await callAs(teacher, unknown)).status).toBe(404);
  });
});
