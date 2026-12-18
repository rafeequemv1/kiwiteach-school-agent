import { describe, expect, it } from 'vitest';
import {
  IISER_SUBJECTS,
  NEET_SUBJECTS,
  richText,
  type SubjectRow,
  subjectPage,
  subjectSlug,
} from '../src/lib/pyq-subject-page';

const row = (n: number, section: string, extra: Partial<SubjectRow> = {}): SubjectRow => ({
  stem: `Question ${n}: find $\\dfrac{1}{2}mv^{2}$ for $\\ce{H2O}$`,
  options: JSON.stringify([
    { label: 'A', text: 'one' },
    { label: 'B', text: 'two' },
    { label: 'C', text: 'three' },
    { label: 'D', text: 'four' },
  ]),
  answer: JSON.stringify({ index: 1 }),
  explanation: `**Key idea:** explanation of ${n}`,
  subject: section.toLowerCase(),
  section,
  images: '[]',
  match_columns: null,
  meta: JSON.stringify({ chapter: 'Current Electricity' }),
  question_number: n,
  year: 2024,
  session: 'main',
  source_note: null,
  ...extra,
});

const page = (rows: SubjectRow[], subject: string, explained = 2) =>
  subjectPage({ exam: NEET_SUBJECTS, year: 2024, subject, rows, explained, years: [2023, 2024] });

describe('past-paper subject page', () => {
  it('renders math as MathML and keeps text safe', () => {
    const html = richText('Speed $v^2$ <b>x</b> **bold**');
    expect(html).toContain('<math');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('<strong>bold</strong>');
    expect(richText('$\\ce{H2SO4}$')).toContain('<math');
  });

  it('falls back to readable text when the math cannot be read', () => {
    expect(richText('$\\frac{1}{$')).not.toContain('<math');
  });

  it('lists only the subject asked, with every answer and the first explanations', () => {
    const rows = [1, 2, 3].map((n) => row(n, 'Physics')).concat([row(51, 'Chemistry')]);
    const html = page(rows, 'physics') ?? '';
    expect(html).toContain(
      '<title>NEET 2024 Physics questions with answer key | KiwiTeach</title>',
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/neet/pyq/2024/physics">',
    );
    expect(html.match(/<li class="q"/g)).toHaveLength(3);
    expect(html.match(/Answer: \(2\)/g)).toHaveLength(3);
    expect(html.match(/explanation of/g)).toHaveLength(2);
    expect(html).toContain('href="/neet/pyq/2024/chemistry"');
    expect(html).toContain('href="/neet/pyq/2023/physics"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('<td>Current Electricity</td><td>3</td>');
  });

  it('puts Botany and Zoology on the Biology page under their own headings', () => {
    expect(subjectSlug({ section: 'Botany', subject: 'biology' })).toBe('biology');
    const html = page([row(101, 'Botany'), row(151, 'Zoology')], 'biology') ?? '';
    expect(html).toContain('<h3>Botany</h3>');
    expect(html).toContain('<h3>Zoology</h3>');
  });

  it('names chapters removed from the syllabus', () => {
    const old = row(4, 'Chemistry', {
      meta: JSON.stringify({ old_chapter: 'Solid State', old_chapter_removed: true }),
    });
    expect(page([old], 'chemistry')).toContain('Solid State (chapter removed from the syllabus)');
  });

  it('gives no page for a subject the paper lacks', () => {
    expect(page([row(1, 'Physics')], 'biology')).toBeNull();
    expect(IISER_SUBJECTS.subjects).toContain('mathematics');
  });
});

describe('past-paper subject page route', () => {
  it('serves a signed-out visitor the subject page, through the tenant guard', async () => {
    const { call } = await import('./support');
    const { insertPyq } = await import('./support-pyq');
    await insertPyq({
      year: 2019,
      number: 7,
      stem: 'Route physics question $v^2$',
      section: 'Physics',
    });
    await insertPyq({
      year: 2019,
      number: 60,
      stem: 'Route chemistry question',
      section: 'Chemistry',
      subject: 'chemistry',
    });
    const res = await call('/neet/pyq/2019/physics');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Route physics question');
    expect(html).not.toContain('Route chemistry question');
    expect((await call('/neet/pyq/2019/mathematics')).status).toBe(404);
  });
});
