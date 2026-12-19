import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { iatChapters, iiserWeightagePage } from '../src/lib/iiser-chapter-pages';
import { call } from './support';
import { insertPyq } from './support-pyq';

const tag = (chapter: string, slug: string, subject: string, cls: number) =>
  JSON.stringify({
    chapter,
    chapter_slug: slug,
    chapter_subject: subject,
    chapter_class: cls,
  });

beforeAll(async () => {
  const rows = [
    { year: 2024, number: 1, chapter: ['Integrals', 'integrals', 'Mathematics', 12] },
    { year: 2025, number: 2, chapter: ['Integrals', 'integrals', 'Mathematics', 12] },
    { year: 2025, number: 3, chapter: ['Sets', 'sets', 'Mathematics', 11] },
  ] as const;
  for (const r of rows) {
    const id = await insertPyq({
      exam: 'iiser-iat',
      year: r.year,
      number: r.number,
      section: 'MATHEMATICS',
      subject: 'mathematics',
      stem: `IAT question ${r.number} on ${r.chapter[0]}`,
    });
    await env.DB.prepare('update questions set meta = ? where id = ?')
      .bind(tag(r.chapter[0], r.chapter[1], r.chapter[2], r.chapter[3]), id)
      .run();
  }
});

describe('IISER chapter pages', () => {
  it('ranks chapters and counts years', () => {
    const list = iatChapters([
      {
        subject: 'Mathematics',
        slug: 'integrals',
        name: 'Integrals',
        class: 12,
        number: 0,
        year: 2024,
        questions: 3,
      },
      {
        subject: 'Mathematics',
        slug: 'integrals',
        name: 'Integrals',
        class: 12,
        number: 0,
        year: 2025,
        questions: 2,
      },
      {
        subject: 'Biology',
        slug: 'evolution',
        name: 'Evolution',
        class: 12,
        number: 0,
        year: 2025,
        questions: 1,
      },
    ]);
    expect(list[0]).toMatchObject({ subject: 'mathematics', total: 5 });
    expect(list[0]?.byYear.size).toBe(2);
    const html = iiserWeightagePage({
      index: [
        {
          subject: 'Physics',
          slug: 'waves',
          name: 'Waves',
          class: 11,
          number: 0,
          year: 2025,
          questions: 4,
        },
      ],
      years: [2024, 2025],
    });
    expect(html).toContain('href="/iiser/pyq/physics/waves"');
    expect(html).toContain('"@type":"Dataset"');
  });

  it('serves the subject hub, a chapter, the weightage and the mock-test page', async () => {
    const hub = await call('/iiser/pyq/mathematics');
    expect(hub.status).toBe(200);
    const h = await hub.text();
    expect(h).toContain('href="/iiser/pyq/mathematics/integrals"');
    expect(h).toContain('"@type":"FAQPage"');
    const ch = await call('/iiser/pyq/mathematics/integrals');
    expect(ch.status).toBe(200);
    expect(await ch.text()).toContain('IAT question 2 on Integrals');
    expect((await call('/iiser/chapter-weightage')).status).toBe(200);
    const mock = await (await call('/iiser/mock-test')).text();
    expect(mock).toContain('href="/iiser/pyq/2025"');
    expect((await call('/iiser/pyq/mathematics/no-such-chapter')).status).toBe(404);
  });
});

describe('IISER paper pages', () => {
  it('link a chapter tag to the IISER chapter page, not a NEET one', async () => {
    const html = await (await call('/iiser/pyq/2025/mathematics')).text();
    expect(html).toContain('href="/iiser/pyq/mathematics/integrals"');
    expect(html).not.toContain('href="/neet/pyq/mathematics/');
  });
});
