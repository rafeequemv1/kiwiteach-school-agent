import { env } from 'cloudflare:workers';
import {
  applyVariant,
  type ClassTestResponse,
  DEFAULT_PAPER_BRANDING,
  DEFAULT_PAPER_LAYOUT,
  type PaperResponse,
  type PaperSettings,
  type PaperVariantsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type Test = z.infer<typeof ClassTestResponse> & ErrorJson;
type Paper = z.infer<typeof PaperResponse> & ErrorJson;
type Settings = z.infer<typeof PaperSettings> & ErrorJson;
type Variants = z.infer<typeof PaperVariantsResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const questions = Array.from({ length: 8 }, () => id());
const school = seed.schoolA;
const { aOwner: owner, aTeacher: teacher, aStudent: student, bTeacher, bOwner } = seed.users;
let testId = '';
const paper = () => `/api/schools/${school}/tests/${testId}/paper`;
const settings = `/api/schools/${school}/paper-settings`;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Print set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Physics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["w","x","y","z"]', ?, 'Easy', '2026', 'test', '{"1":"/files/q/b.png"}', 'none',
           0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Print question ${i + 1}`, i % 4),
    ),
  ]);
  const made = await callAs<Test>(teacher, `/api/schools/${school}/tests`, {
    method: 'POST',
    body: { name: 'Print test', chapters: [{ chapterId: chapter, count: 8 }] },
  });
  testId = made.body.test.id;
});

describe('paper printing', () => {
  it('starts from the defaults and saves a layout for the test', async () => {
    const first = await callAs<Paper>(teacher, paper());
    expect(first.status).toBe(200);
    expect(first.body.layout).toEqual(DEFAULT_PAPER_LAYOUT);
    // Multiple-choice papers start in two columns, as the old app printed them.
    expect(first.body.layout.columns).toBe(2);
    expect(first.body.layoutSaved).toBe(false);
    expect(first.body.branding).toEqual(DEFAULT_PAPER_BRANDING);
    expect(first.body.schoolName).toBe('Alpha School');
    expect(first.body.variants).toEqual([]);
    expect(first.body.canSetDefaults).toBe(false);
    expect((await callAs<Paper>(owner, paper())).body.canSetDefaults).toBe(true);
    expect(first.body.test.questions).toHaveLength(8);
    expect(first.body.test.questions[0]?.subjectName).toBe('Physics');

    // A layout saved with one column keeps it.
    const layout = { ...DEFAULT_PAPER_LAYOUT, columns: 1, font: 'computer-modern', fontSize: 10 };
    const saved = await callAs(teacher, `${paper()}/layout`, {
      method: 'PATCH',
      body: { layout },
    });
    expect(saved.status).toBe(200);
    const again = await callAs<Paper>(teacher, paper());
    expect(again.body.layout).toEqual(layout);
    expect(again.body.layoutSaved).toBe(true);

    const bad = await callAs<ErrorJson>(teacher, `${paper()}/layout`, {
      method: 'PATCH',
      body: { layout: { ...layout, fontSize: 99 } },
    });
    expect(bad.status).toBe(400);
  });

  it('keeps figure sizes and hidden options, and fills them in for older layouts', async () => {
    const before = await callAs<Paper>(teacher, paper());
    // A layout saved before these fields existed.
    const { showChoices: _choices, figureSizes: _sizes, ...old } = before.body.layout;
    const id = before.body.test.questions[0]?.id ?? '';
    const patch = (layout: object) =>
      callAs<{ layout: Paper['layout'] }>(teacher, `${paper()}/layout`, {
        method: 'PATCH',
        body: { layout },
      });
    const filled = await patch(old);
    expect(filled.body.layout).toMatchObject({ showChoices: true, figureSizes: {} });
    await patch({ ...old, showChoices: false, figureSizes: { [id]: 'large' } });
    const after = await callAs<Paper>(teacher, paper());
    expect(after.body.layout).toMatchObject({ showChoices: false, figureSizes: { [id]: 'large' } });
    expect((await patch({ ...old, figureSizes: { [id]: 'huge' } })).status).toBe(400);
    await patch(before.body.layout);
  });

  it('lets the owner set branding and a school default; teachers only read them', async () => {
    const branding = { ...DEFAULT_PAPER_BRANDING, footerText: 'Main road, Pune', watermark: true };
    const denied = await callAs(teacher, settings, { method: 'PATCH', body: { branding } });
    expect(denied.status).toBe(403);
    const saved = await callAs<Settings>(owner, settings, { method: 'PATCH', body: { branding } });
    expect(saved.status).toBe(200);
    expect(saved.body.branding).toEqual(branding);
    expect(saved.body.defaults).toEqual(DEFAULT_PAPER_LAYOUT);

    const defaults = { ...DEFAULT_PAPER_LAYOUT, paperSize: 'letter', showMarks: true };
    const both = await callAs<Settings>(owner, settings, { method: 'PATCH', body: { defaults } });
    expect(both.body).toEqual({ branding, defaults });
    expect((await callAs<Settings>(teacher, settings)).body).toEqual({ branding, defaults });
    expect((await callAs(student, settings)).status).toBe(403);

    // A new test takes the school's default; the earlier test keeps its own layout.
    const other = await callAs<Test>(teacher, `/api/schools/${school}/tests`, {
      method: 'POST',
      body: { name: 'Default layout', chapters: [{ chapterId: chapter, count: 2 }] },
    });
    const fresh = await callAs<Paper>(
      teacher,
      `/api/schools/${school}/tests/${other.body.test.id}/paper`,
    );
    expect(fresh.body.layout).toEqual(defaults);
    expect(fresh.body.branding).toEqual(branding);
    expect((await callAs<Paper>(teacher, paper())).body.layout.paperSize).toBe('a4');
  });

  it('makes sets A to D with the answers following their options', async () => {
    const made = await callAs<Variants>(teacher, `${paper()}/variants`, {
      method: 'POST',
      body: { sets: 4, shuffleOptions: true },
    });
    expect(made.status).toBe(201);
    expect(made.body.variants.map((v) => v.setCode)).toEqual(['A', 'B', 'C', 'D']);
    const loaded = await callAs<Paper>(teacher, paper());
    expect(loaded.body.variants).toEqual(made.body.variants);

    const canonical = loaded.body.test.questions;
    const [a, ...rest] = loaded.body.variants;
    expect(a?.questionOrder).toEqual(canonical.map((q) => q.id));
    expect(a?.optionOrders).toEqual({});
    for (const v of rest) {
      expect([...v.questionOrder].sort()).toEqual(canonical.map((q) => q.id).sort());
      const set = applyVariant(canonical, v);
      for (const q of set) {
        const original = canonical.find((o) => o.id === q.id);
        if (!original || original.correctIndex === null || q.correctIndex === null) {
          throw new Error('missing answer');
        }
        expect(q.options[q.correctIndex]).toBe(original.options[original.correctIndex]);
        // The picture on option "x" (index 1) moves with it.
        expect(q.optionImageUrls[String(q.options.indexOf('x'))]).toBe('/files/q/b.png');
      }
    }
    expect(rest.some((v) => Object.keys(v.optionOrders).length > 0)).toBe(true);

    // Making them again replaces them; fewer sets leave no old ones behind.
    const two = await callAs<Variants>(teacher, `${paper()}/variants`, {
      method: 'POST',
      body: { sets: 2 },
    });
    expect(two.body.variants.map((v) => [v.setCode, v.shuffleOptions])).toEqual([
      ['A', false],
      ['B', false],
    ]);
    expect((await callAs<Paper>(teacher, paper())).body.variants).toHaveLength(2);

    const tooMany = await callAs(teacher, `${paper()}/variants`, {
      method: 'POST',
      body: { sets: 5 },
    });
    expect(tooMany.status).toBe(400);

    const cleared = await callAs(teacher, `${paper()}/variants`, { method: 'DELETE' });
    expect(cleared.status).toBe(200);
    expect((await callAs<Paper>(teacher, paper())).body.variants).toEqual([]);
  });

  it('keeps papers and settings inside their school', async () => {
    const otherSchool = `/api/schools/${seed.schoolB}/tests/${testId}/paper`;
    expect((await callAs(bTeacher, otherSchool)).status).toBe(404);
    expect((await callAs(bTeacher, paper())).status).toBe(404);
    expect(
      (await callAs(bTeacher, `${paper()}/variants`, { method: 'POST', body: { sets: 2 } })).status,
    ).toBe(404);
    expect(
      (
        await callAs(bTeacher, `${paper()}/layout`, {
          method: 'PATCH',
          body: { layout: DEFAULT_PAPER_LAYOUT },
        })
      ).status,
    ).toBe(404);
    expect((await callAs(bTeacher, `${paper()}/variants`, { method: 'DELETE' })).status).toBe(404);
    expect((await callAs(bOwner, settings)).status).toBe(404);
    expect(
      (await callAs(bOwner, settings, { method: 'PATCH', body: { branding: {} } })).status,
    ).toBe(404);
    // School B's own settings are untouched by school A's.
    const own = await callAs<Settings>(bOwner, `/api/schools/${seed.schoolB}/paper-settings`);
    expect(own.body.branding).toEqual(DEFAULT_PAPER_BRANDING);

    expect((await callAs(student, paper())).status).toBe(403);
    expect(
      (await callAs(student, `${paper()}/variants`, { method: 'POST', body: { sets: 2 } })).status,
    ).toBe(403);
    // Another school's test id under this school is not found.
    const missing = `/api/schools/${school}/tests/${id()}/paper`;
    expect((await callAs(teacher, missing)).status).toBe(404);
    expect(
      (await callAs(teacher, `${missing}/variants`, { method: 'POST', body: { sets: 2 } })).status,
    ).toBe(404);
  });
});
