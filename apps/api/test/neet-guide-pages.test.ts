import { describe, expect, it } from 'vitest';
import {
  bestBooksPage,
  CITIES_ABROAD,
  coursesPage,
  examCentresPage,
  preparationPage,
} from '../src/lib/neet-guide-pages';
import type { ChapterYear } from '../src/lib/pyq-chapter-page';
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
    questions: 6,
  },
  {
    subject: 'Physics',
    slug: 'units-and-measurements',
    name: 'Units and Measurements',
    class: 11,
    number: 1,
    year: 2024,
    session: 'main',
    questions: 2,
  },
  {
    subject: 'Zoology',
    slug: 'evolution',
    name: 'Evolution',
    class: 12,
    number: 6,
    year: 2023,
    session: 'main',
    questions: 4,
  },
];

describe('NEET guide pages', () => {
  it('counts questions per NCERT book', () => {
    const html = bestBooksPage({ index });
    expect(html).toContain('<strong>Class 12 books gave 83%</strong>');
    expect(html).toContain('https://ncert.nic.in/textbook.php');
    expect(html).toContain('<td>NCERT Physics Part I and Part II, Class 12</td><td>6</td>');
  });

  it('builds the plan from the weightage', () => {
    const html = preparationPage({ index });
    expect(html).toContain('<strong>Biology is half the paper</strong>');
    expect(html).toContain('href="/neet/pyq/physics/current-electricity"');
  });

  it('states official exam-centre and course facts with their sources', () => {
    const centres = examCentresPage();
    expect(CITIES_ABROAD).toHaveLength(14);
    expect(centres).toContain('551 cities in India and 14 cities abroad, at over 5,432 centres');
    expect(centres).toContain('Notice_20260413003710.pdf');
    const courses = coursesPage();
    expect(courses).toContain('1,39,864 MBBS seats');
    expect(courses).toContain('858 seats in 2026-27');
  });

  it('are served to signed-out visitors', async () => {
    for (const path of [
      '/neet/best-books',
      '/neet/preparation-strategy',
      '/neet/exam-centres',
      '/neet/courses-after-neet',
      '/neet/deleted-syllabus',
    ])
      expect((await call(path)).status, path).toBe(200);
  });
});

describe('NEET cutoff page', () => {
  it('shows NTA cutoffs by year with their sources', async () => {
    const { cutoffPage, CUTOFFS } = await import('../src/lib/neet-cutoff-page');
    expect(CUTOFFS.years.map((y) => y.year)).toEqual([
      2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026,
    ]);
    for (const y of CUTOFFS.years) expect(y.rows).toHaveLength(8);
    const html = cutoffPage();
    expect(html).toContain('<td>UR/EWS</td><td>50th</td><td>720–137</td><td>10,14,372</td>');
    expect(html).toContain('re-examination held on 21 June 2026');
    expect(html).toContain('Notice_20211101224556.pdf');
    expect((await call('/neet/cutoff')).status).toBe(200);
  });
});
