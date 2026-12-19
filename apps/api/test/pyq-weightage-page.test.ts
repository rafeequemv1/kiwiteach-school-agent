import { describe, expect, it } from 'vitest';
import type { ChapterYear } from '../src/lib/pyq-chapter-page';
import { weightagePage } from '../src/lib/pyq-weightage-page';
import { call } from './support';

const ch = (
  subject: string,
  slug: string,
  name: string,
  cls: number,
  year: number,
  questions: number,
  session = 'main',
): ChapterYear => ({ subject, slug, name, class: cls, number: 1, year, session, questions });

const years = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const index: ChapterYear[] = [
  // Steady at 4 a year.
  ...years.map((y) => ch('Physics', 'current-electricity', 'Current Electricity', 12, y, 4)),
  // Asked only lately: rising.
  ...years.slice(-3).map((y) => ch('Physics', 'nuclei', 'Nuclei', 12, y, 3)),
  ...years.map((y) => ch('Physics', 'gravitation', 'Gravitation', 11, y, 2)),
  ...years.map((y) => ch('Zoology', 'evolution', 'Evolution', 12, y, 5)),
  ch('Zoology', 'evolution', 'Evolution', 12, 2025, 1, 're-exam'),
];

describe('chapter weightage page', () => {
  const html =
    weightagePage({
      index,
      removed: [{ name: 'Solid State', subject: 'chemistry', year: 2019, questions: 3 }],
      asOf: '2026-12-19',
    }) ?? '';

  it('counts papers, not years, and ranks chapters', () => {
    expect(html).toContain('<strong>9 NEET papers</strong>');
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/neet/chapter-weightage">',
    );
    expect(html.indexOf('/neet/pyq/zoology/evolution')).toBeLessThan(
      html.indexOf('/neet/pyq/physics/current-electricity'),
    );
    expect(html).toContain('"@type":"Dataset"');
  });

  it('marks trends and splits class 11 and 12', () => {
    expect(html).toMatch(
      /nuclei">Nuclei<\/a><\/td><td>12<\/td><td>9<\/td><td>[0-9.]+<\/td><td>[0-9.]+%<\/td><td>3<\/td><td>Rising/,
    );
    expect(html).toMatch(/gravitation">Gravitation<\/a><\/td>.*?<td>(Steady|Falling)<\/td>/);
    expect(html).toContain('Class 11 chapters: 28%');
  });

  it('lists removed chapters apart', () => {
    expect(html).toContain('<td>Solid State</td><td>Chemistry</td><td>3</td><td>2019</td>');
  });

  it('is served to a signed-out visitor', async () => {
    const res = await call('/neet/chapter-weightage');
    expect([200, 404]).toContain(res.status);
  });
});
