import { describe, expect, it } from 'vitest';
import type { ChapterYear } from '../src/lib/pyq-chapter-page';
import { PATTERN, patternPage } from '../src/lib/pyq-pattern-page';
import { call } from './support';

const index: ChapterYear[] = [
  {
    subject: 'Physics',
    slug: 'current-electricity',
    name: 'Current Electricity',
    class: 12,
    number: 3,
    year: 2024,
    session: 'main',
    questions: 3,
  },
  {
    subject: 'Physics',
    slug: 'gravitation',
    name: 'Gravitation',
    class: 11,
    number: 7,
    year: 2024,
    session: 'main',
    questions: 1,
  },
];

describe('NEET exam pattern page', () => {
  const html = patternPage({
    index,
    papers: [
      { year: 2024, session: 'main', questions: 200 },
      { year: 2012, session: 'aipmt-mains', questions: 120 },
    ],
  });

  it('states the official pattern and marking', () => {
    expect(PATTERN.subjects.reduce((n, s) => n + s.questions, 0)).toBe(180);
    expect(PATTERN.subjects.reduce((n, s) => n + s.marks, 0)).toBe(720);
    expect(PATTERN.mediums).toHaveLength(13);
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/neet/exam-pattern">',
    );
    expect(html).toContain('<strong>180 compulsory multiple-choice questions</strong>');
    expect(html).toContain('<li>Wrong answer: <strong>−1</strong></li>');
    expect(html).toContain(PATTERN.bulletin);
  });

  it('adds what the past papers show', () => {
    expect(html).toContain('Class 12 chapters carry about 75% of Physics questions');
    expect(html.indexOf('>2012<')).toBeLessThan(html.indexOf('>2024<'));
    expect(html).toContain('AIPMT Mains');
  });

  it('is served to a signed-out visitor', async () => {
    const res = await call('/neet/exam-pattern');
    expect(res.status).toBe(200);
  });
});
