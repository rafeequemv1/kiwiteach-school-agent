import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { forgetChapterIndex } from '../src/lib/page-guard';
import { type ChapterYear, chapterPage, subjectHubPage } from '../src/lib/pyq-chapter-page';
import type { SubjectRow } from '../src/lib/pyq-subject-page';
import { call } from './support';
import { insertPyq } from './support-pyq';

const meta = {
  chapter: 'Current Electricity',
  chapter_slug: 'current-electricity',
  chapter_subject: 'Physics',
  chapter_class: 12,
  chapter_number: 3,
};

const row = (year: number, n: number, topic: string): SubjectRow => ({
  stem: `Question ${n} of ${year}: power $P = I^2R$`,
  options: JSON.stringify(['1', '2', '3', '4'].map((text) => ({ text }))),
  answer: JSON.stringify({ index: 2 }),
  explanation: `Explanation for ${year} Q${n}`,
  subject: 'physics',
  section: 'Physics',
  images: '[]',
  match_columns: null,
  meta: JSON.stringify(meta),
  question_number: n,
  year,
  session: 'main',
  source_note: null,
  topic,
});

const index: ChapterYear[] = [
  {
    ...meta,
    subject: 'Physics',
    slug: meta.chapter_slug,
    name: meta.chapter,
    class: 12,
    number: 3,
    year: 2024,
    questions: 2,
  },
  {
    ...meta,
    subject: 'Physics',
    slug: meta.chapter_slug,
    name: meta.chapter,
    class: 12,
    number: 3,
    year: 2023,
    questions: 1,
  },
  {
    subject: 'Physics',
    slug: 'nuclei',
    name: 'Nuclei',
    class: 12,
    number: 13,
    year: 2024,
    questions: 1,
  },
  {
    subject: 'Botany',
    slug: 'plant-kingdom',
    name: 'Plant Kingdom',
    class: 11,
    number: 3,
    year: 2024,
    questions: 4,
  },
  {
    subject: 'Zoology',
    slug: 'evolution',
    name: 'Evolution',
    class: 12,
    number: 6,
    year: 2023,
    questions: 2,
  },
];

describe('chapter pages', () => {
  it('shows every question of the chapter, newest first, with counts and topics', () => {
    const rows = [
      row(2024, 12, 'Wheatstone bridge'),
      row(2024, 30, 'Wheatstone bridge'),
      row(2023, 5, 'Kirchhoff'),
    ];
    const html =
      chapterPage({
        subject: 'physics',
        slug: 'current-electricity',
        rows,
        index,
        explained: 2,
        years: [2023, 2024],
      }) ?? '';
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/neet/pyq/physics/current-electricity">',
    );
    expect(html).toContain('<h1>Current Electricity: NEET previous year questions</h1>');
    expect(html).toContain('<strong>3 NEET questions</strong>');
    expect(html.match(/<li class="q"/g)).toHaveLength(3);
    expect(html.match(/class="ex"/g)).toHaveLength(2);
    expect(html).toContain('href="/neet/pyq/2024/physics#q12"');
    expect(html).toContain('<td>Wheatstone bridge</td><td>2</td>');
    expect(html).toContain('href="/neet/pyq/physics/nuclei"');
    expect(html).toContain('"alignmentType":"educationalSubject"');
  });

  it('gives no page for an unknown chapter', () => {
    expect(
      chapterPage({
        subject: 'physics',
        slug: 'nope',
        rows: [],
        index,
        explained: 2,
        years: [2024],
      }),
    ).toBeNull();
  });

  it('ranks chapters on the hub; Biology lists Botany and Zoology', () => {
    const physics = subjectHubPage({ subject: 'physics', index, years: [2023, 2024] }) ?? '';
    expect(physics.indexOf('current-electricity')).toBeLessThan(physics.indexOf('/nuclei'));
    expect(physics).not.toContain('plant-kingdom');
    const biology = subjectHubPage({ subject: 'biology', index, years: [2023, 2024] }) ?? '';
    expect(biology).toContain('<h3>Botany</h3>');
    expect(biology).toContain('href="/neet/pyq/zoology/evolution"');
  });
});

describe('chapter page routes', () => {
  it('serve a signed-out visitor through the tenant guard', async () => {
    const id = await insertPyq({
      year: 2018,
      number: 9,
      stem: 'Chapter route question',
      section: 'Physics',
    });
    await env.DB.prepare('update questions set meta = ? where id = ?')
      .bind(JSON.stringify({ ...meta, chapter_slug: 'route-chapter' }), id)
      .run();
    const page = await call('/neet/pyq/physics/route-chapter');
    expect(page.status).toBe(200);
    const text = await page.text();
    expect(text).toContain('Chapter route question');
    const hub = await call('/neet/pyq/physics');
    expect(hub.status).toBe(200);
    expect(await hub.text()).toContain('href="/neet/pyq/physics/route-chapter"');
    expect((await call('/neet/pyq/physics/no-such-chapter')).status).toBe(404);
  });
});

describe('chapter index', () => {
  it('keeps two chapters of the same paper apart', async () => {
    const tag = async (n: number, slug: string, name: string) => {
      const id = await insertPyq({
        year: 2017,
        number: n,
        stem: `Index ${slug} ${n}`,
        section: 'Physics',
      });
      await env.DB.prepare('update questions set meta = ? where id = ?')
        .bind(
          JSON.stringify({
            ...meta,
            chapter: name,
            chapter_slug: slug,
            chapter_subject: 'Chemistry',
          }),
          id,
        )
        .run();
    };
    await tag(1, 'index-one', 'Index One');
    await tag(2, 'index-one', 'Index One');
    await tag(3, 'index-two', 'Index Two');
    forgetChapterIndex('neet');
    const html = await (await call('/neet/pyq/chemistry')).text();
    expect(html).toMatch(
      /index-one">Index One<\/a><\/td><td>12<\/td><td>1 of \d+<\/td><td>[0-9.]+<\/td><td>2<\/td>/,
    );
    expect(html).toMatch(
      /index-two">Index Two<\/a><\/td><td>12<\/td><td>1 of \d+<\/td><td>[0-9.]+<\/td><td>1<\/td>/,
    );
  });
});
