import { describe, expect, it } from 'vitest';
import { NEET_SYLLABUS } from '../src/lib/neet-syllabus';
import type { ChapterYear } from '../src/lib/pyq-chapter-page';
import { syllabusPage } from '../src/lib/pyq-syllabus-page';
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
    questions: 4,
  },
  {
    subject: 'Zoology',
    slug: 'evolution',
    name: 'Evolution',
    class: 12,
    number: 6,
    year: 2024,
    session: 'main',
    questions: 5,
  },
  {
    subject: 'Zoology',
    slug: 'evolution',
    name: 'Evolution',
    class: 12,
    number: 6,
    year: 2023,
    session: 'main',
    questions: 3,
  },
];

describe('NEET syllabus page', () => {
  it('has the official 50 units, numbered in order, each chapter in one unit', () => {
    expect(NEET_SYLLABUS.map((s) => s.units.length)).toEqual([20, 20, 10]);
    for (const s of NEET_SYLLABUS)
      expect(s.units.map((u) => u.unit)).toEqual(s.units.map((_, i) => i + 1));
    const keys = NEET_SYLLABUS.flatMap((s) => s.units.flatMap((u) => u.chapters));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(80);
  });

  it('shows units with their chapters, counts and the official source', () => {
    const html = syllabusPage({ index });
    expect(html).toContain('<link rel="canonical" href="https://www.kiwiteach.com/neet/syllabus">');
    expect(html).toContain('Unit 12: Current Electricity');
    expect(html).toContain(
      '<a href="/neet/pyq/physics/current-electricity">Current Electricity</a>',
    );
    expect(html).toContain('U-14023/19/NEET (UG Exam)/UGMEB');
    expect(html).toContain('https://nta.ac.in/Download/Notice/Notice_20260108180635.pdf');
    // Genetics and Evolution: 8 questions over 2 papers.
    expect(html).toMatch(
      /Unit 7: Genetics and Evolution<\/a><\/td><td>Biology<\/td><td>8<\/td><td>4\.0<\/td>/,
    );
  });

  it('is served to a signed-out visitor', async () => {
    const res = await call('/neet/syllabus');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('Unit 1: Physics and Measurement');
  });
});
