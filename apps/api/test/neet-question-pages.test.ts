import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { NEET_MOCKS } from '../src/lib/neet-mocks';
import { QUESTION_PAGES, questionHeading, similarPages } from '../src/lib/neet-question-pages';
import { call } from './support';
import { insertPyq } from './support-pyq';

const page = QUESTION_PAGES[0] as (typeof QUESTION_PAGES)[number];
const sibling = similarPages(page)[0] as (typeof QUESTION_PAGES)[number];

beforeAll(async () => {
  await insertPyq({
    id: page.id,
    year: 2012,
    number: 2,
    stem: 'The power dissipated in the circuit shown in the figure is 30 Watts. The value of R is-',
  });
  await insertPyq({
    id: sibling.id,
    year: 2015,
    number: 7,
    stem: 'A potentiometer wire has length 4 m and resistance 8 Ω.',
  });
  await env.DB.prepare(
    `update questions set explanation = ?, ncert_source = ?, difficulty = 'easy', time_to_solve = 60,
       meta = json_object('chapter', 'Current Electricity', 'chapter_subject', 'Physics',
         'chapter_slug', 'current-electricity')
     where id = ?`,
  )
    .bind(
      '**Key idea:** both resistors share the cell.',
      'NCERT Class 12 Physics, Chapter 3 Current Electricity, Section 3.9',
      page.id,
    )
    .run();
});

describe('NEET question pages', () => {
  it('never give a page to a question in the full mocks, and slugs are unique', () => {
    const mocks = new Set(NEET_MOCKS.flatMap((m) => m.ids));
    expect(QUESTION_PAGES.filter((p) => mocks.has(p.id))).toEqual([]);
    expect(new Set(QUESTION_PAGES.map((p) => p.slug)).size).toBe(QUESTION_PAGES.length);
    for (const p of QUESTION_PAGES) {
      expect(p.slug).toMatch(new RegExp(`^[a-z0-9-]+-neet-20\\d\\d-${p.id.slice(0, 8)}$`));
      expect(p.slug.length).toBeLessThanOrEqual(75);
    }
  });

  it('moves an earlier slug to the page for good', async () => {
    const moved = QUESTION_PAGES.find((p) => p.from);
    if (!moved?.from) throw new Error('no moved page');
    const res = await call(`/neet/questions/${moved.from}`);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(`/neet/questions/${moved.slug}`);
  });

  it('heads a page with the question in plain words', () => {
    expect(questionHeading('175. If $x=\\dfrac{1}{2}$ then what is y?')).toBe(
      'If x=(1)/(2) then what is y?',
    );
    expect(
      questionHeading(
        'An angle of $30^{\\circ}$ with a field of $2 \\times 10^{17}$ and $\\mathrm{K^+}$ ions',
      ),
    ).toBe('An angle of 30° with a field of 2 × 10¹⁷ and K⁺ ions');
    expect(
      questionHeading('Match List I with List II:\nList I | List II\nA. oleum | I. heat'),
    ).toBe('Match List I with List II:');
    const long = questionHeading(`${'word '.repeat(60)}end`);
    expect(long.length).toBeLessThanOrEqual(121);
    expect(long.endsWith('…')).toBe(true);
  });

  it('serves a question with its answer, explanation, NCERT line and similar questions', async () => {
    const res = await call(`/neet/questions/${page.slug}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(
      '<h1>The power dissipated in the circuit shown in the figure is 30 Watts.',
    );
    expect(html).toContain('<summary>Check answer</summary><p class="key">Answer: (2)</p>');
    expect(html).toContain('both resistors share the cell');
    expect(html).toContain('Where this is in NCERT');
    expect(html).toContain('href="/neet/pyq/physics/current-electricity"');
    expect(html).toContain(`href="/neet/questions/${sibling.slug}"`);
    expect(html).toContain(
      `<link rel="canonical" href="https://www.kiwiteach.com/neet/questions/${page.slug}">`,
    );
  });

  it('lists the pages on the hub, and 404s an unknown slug', async () => {
    const hub = await (await call('/neet/questions')).text();
    expect(hub).toContain(`href="/neet/questions/${page.slug}"`);
    expect((await call('/neet/questions/00000000-no-such-question')).status).toBe(404);
  });
});
