import { env } from 'cloudflare:workers';
import type { PracticeSetResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

/**
 * Where two features meet: the class test creator's question picking honours
 * syllabus exclusions (the school's, and a class's when the test is for one),
 * and practice never offers retired questions.
 */

const id = () => crypto.randomUUID();
const kb = id();
const optics = id();
const waves = id();
const klass = id();
// Optics: three on "Lenses", three on "Mirrors". Waves: three, one retired.
const opticsQs = Array.from({ length: 6 }, () => id());
const wavesQs = [id(), id(), id()];
const school = seed.schoolA;
const teacher = seed.users.aTeacher;
const base = `/api/schools/${school}`;

const question = (q: string, chapter: string, topic: string, i: number) =>
  env.DB.prepare(
    `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
       difficulty, topic_tag, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
       figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
     values (?, ?, ?, '["a","b","c","d"]', 1, 'Since.', 'Easy', ?, '2026', 'test', '{}', 'none', 0.5,
       'regular', 0, 1, '{}', 'auto', '[]')`,
  ).bind(q, chapter, `Q ${i}`, topic);

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Merge set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, subject_name, class_id, kb_id, name, created_at)
       values (?, 's', 'Physics', 'c', ?, 'Optics', '2026'), (?, 's', 'Physics', 'c', ?, 'Waves', '2026')`,
    ).bind(optics, kb, waves, kb),
    ...opticsQs.map((q, i) => question(q, optics, i < 3 ? 'Lenses' : 'Mirrors', i)),
    ...wavesQs.map((q, i) => question(q, waves, 'Sound', i)),
    env.DB.prepare(
      `insert into school_classes (id, school_id, name, join_code) values (?, ?, '12 B', ?)`,
    ).bind(klass, school, 'MRG12BXYZW'),
    env.DB.prepare("update questions set retired_at = 1, status = 'retired' where id = ?").bind(
      wavesQs[0],
    ),
  ]);
});

type Made = { test: { questions: { id: string; topicTag: string }[] } } & ErrorJson & {
    shortfalls: { wanted: number; found: number }[];
  };
const makeTest = (body: Record<string, unknown>) =>
  callAs<Made>(teacher, `${base}/tests`, {
    method: 'POST',
    body: { name: 'Merge test', chapters: [{ chapterId: optics, count: 6 }], ...body },
  });

describe('syllabus exclusions in the class test creator', () => {
  it('leaves out what the class’s syllabus excludes, only for that class', async () => {
    const excluded = await callAs(teacher, `${base}/syllabus/exclusions`, {
      method: 'POST',
      body: { classId: klass, chapterId: optics, topic: 'Lenses' },
    });
    expect(excluded.status).toBe(201);

    const forClass = await makeTest({ classId: klass });
    expect(forClass.status).toBe(201);
    expect(forClass.body.test.questions).toHaveLength(3);
    expect(forClass.body.test.questions.every((q) => q.topicTag === 'Mirrors')).toBe(true);
    expect(forClass.body.shortfalls).toMatchObject([{ wanted: 6, found: 3 }]);

    // Without the class, its exclusions do not apply.
    const general = await makeTest({});
    expect(general.body.test.questions).toHaveLength(6);

    // A topic pick on an excluded topic finds nothing for that class.
    const lenses = await makeTest({
      classId: klass,
      chapters: [{ chapterId: optics, count: 2, topics: ['Lenses'] }],
    });
    expect([lenses.status, lenses.body.error.code]).toEqual([409, 'no_questions']);
  });
});

describe('practice and retired questions', () => {
  it('never offers a retired question', async () => {
    type Set = z.infer<typeof PracticeSetResponse>;
    const set = await callAs<Set>(seed.users.aStudent, `${base}/practice`, {
      method: 'POST',
      body: { chapterIds: [waves], count: 5, feedback: 'end' },
    });
    expect(set.status).toBe(201);
    const ids = set.body.questions.map((q) => q.id);
    expect(ids).toHaveLength(2);
    expect(ids).not.toContain(wavesQs[0]);
  });
});
