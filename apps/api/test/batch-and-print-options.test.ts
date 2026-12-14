import { env } from 'cloudflare:workers';
import type {
  BankQuestionsResponse,
  ClassTest as ClassTestSchema,
  PaperLayout,
  PrintQuestionMeta,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

/** The repeater / regular batch filter in the test creator, and the print options' bank details. */

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const regular = [id(), id()];
const repeater = [id(), id(), id()];

beforeAll(async () => {
  const row = (qid: string, batch: string) =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
         time_to_solve, quality_rating, source_figure_url, created_at, source, option_image_urls, visual_type,
         sample_key, student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, ?, 'Batch question', '["a","b"]', 0, 'Easy', 60, 4, '/files/question-figures/src.png',
         '2026-01-01', 'test', '{}', 'none', 0.5, ?, 0, 1, '{}', 'auto', '[]')`,
    ).bind(qid, chapter, batch);
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Batch set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, subject_name, name, created_at)
       values (?, 's', 'c', ?, 'Biology', 'Cells', '2026')`,
    ).bind(chapter, kb),
    ...regular.map((q) => row(q, 'regular')),
    ...repeater.map((q) => row(q, 'repeater')),
    env.DB.prepare('insert into question_bank_grants (school_id, kb_id) values (?, ?)').bind(
      seed.schoolA,
      kb,
    ),
  ]);
});

describe('student batch filter', () => {
  it('the bank and the test creator pick only that batch', async () => {
    const bank = await callAs<z.infer<typeof BankQuestionsResponse>>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/question-bank/questions?chapterId=${chapter}&batch=repeater`,
    );
    expect(bank.body.questions.map((q) => q.id).sort()).toEqual([...repeater].sort());
    const made = await callAs<{ test: z.infer<typeof ClassTestSchema> } & ErrorJson>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests`,
      {
        method: 'POST',
        body: {
          name: 'Regular batch',
          chapters: [{ chapterId: chapter, count: 5 }],
          studentBatch: 'regular',
        },
      },
    );
    expect(made.status).toBe(201);
    expect(made.body.test.questions.map((q) => q.id).sort()).toEqual([...regular].sort());
  });
});

describe('print options', () => {
  it('saves the new layout options and sends the bank details a paper prints', async () => {
    const made = await callAs<{ test: z.infer<typeof ClassTestSchema> }>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests`,
      {
        method: 'POST',
        body: { name: 'Print options', chapters: [{ chapterId: chapter, count: 2 }] },
      },
    );
    const testId = made.body.test.id;
    const paperPath = `/api/schools/${seed.schoolA}/tests/${testId}/paper`;
    const before = await callAs<{ layout: PaperLayout }>(seed.users.aTeacher, paperPath);
    const layout = {
      ...before.body.layout,
      showTopic: true,
      showTime: true,
      gridView: true,
      answerLines: 6,
    };
    const saved = await callAs(seed.users.aTeacher, `${paperPath}/layout`, {
      method: 'PATCH',
      body: { layout },
    });
    expect(saved.status).toBe(200);
    const paper = await callAs<{
      layout: PaperLayout;
      questionMeta: Record<string, PrintQuestionMeta>;
    }>(seed.users.aTeacher, paperPath);
    expect(paper.body.layout).toMatchObject({
      showTopic: true,
      showTime: true,
      gridView: true,
      answerLines: 6,
    });
    const first = made.body.test.questions[0]?.id ?? '';
    expect(paper.body.questionMeta[first]).toEqual({
      timeToSolve: 60,
      qualityRating: 4,
      sourceFigureUrl: '/files/question-figures/src.png',
    });
    // Another school cannot read the paper.
    expect((await callAs(seed.users.bTeacher, paperPath)).status).toBe(404);
  });
});
