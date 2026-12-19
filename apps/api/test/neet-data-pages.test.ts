import { describe, expect, it } from 'vitest';
import {
  biologyDiagramsPage,
  deletedSyllabusPage,
  mostRepeatedPage,
} from '../src/lib/neet-data-pages';
import { NCERT_SECTIONS, ncertSectionsTable } from '../src/lib/neet-ncert-sections';
import type { SubjectRow } from '../src/lib/pyq-subject-page';
import { call } from './support';

const row = (o: Omit<Partial<SubjectRow>, 'meta'> & { id: string; meta: object }): SubjectRow =>
  ({
    stem: 'Identify the part labelled A in the figure.',
    options: JSON.stringify(['A', 'B', 'C', 'D'].map((label) => ({ label, text: label }))),
    answer: '{"index":1}',
    explanation: 'Because it is.',
    question_type: 'mcq_single',
    difficulty: 'easy',
    subject: 'Biology',
    topic: 'Flower',
    images: '["question-figures/pyq/neet-2020/x-f.png"]',
    match_columns: null,
    section: 'Botany',
    question_number: 12,
    year: 2020,
    session: 'main',
    paper_code: null,
    ...o,
    meta: JSON.stringify(o.meta),
  }) as unknown as SubjectRow;

describe('NEET data pages', () => {
  it('counts NCERT sections by chapter, with a table on the chapter page', () => {
    expect(NCERT_SECTIONS.length).toBeGreaterThan(500);
    const html = ncertSectionsTable('physics/current-electricity', 'Current Electricity');
    expect(html).toContain('<h2 id="ncert">NCERT sections asked</h2>');
    expect(html).toContain('3.9 Electrical Energy, Power');
  });

  it('ranks the most repeated NCERT sections by years asked', () => {
    const html = mostRepeatedPage({
      names: new Map([['botany/organisms-and-populations', 'Organisms and Populations']]),
      papers: 17,
      years: [
        2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026,
      ],
    });
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/neet/most-repeated-topics">',
    );
    expect(html).toContain('11.1.4 Population Interactions');
    expect(html).toContain('href="/neet/pyq/botany/organisms-and-populations#ncert"');
    expect(html).toContain('"@type":"FAQPage"');
  });

  it('shows biology figure questions but keeps mock questions back', () => {
    const html = biologyDiagramsPage({
      rows: [
        row({ id: 'a', meta: { chapter: 'Morphology of Flowering Plants' } }),
        row({ id: 'mock', meta: { chapter: 'Animal Kingdom' }, stem: 'Kept for the mock' }),
      ],
      hidden: new Set(['mock']),
    });
    expect(html).toContain('<strong>1 NEET questions</strong>');
    expect(html).toContain('/files/question-figures/pyq/neet-2020/x-f.png');
    expect(html).not.toContain('Kept for the mock');
  });

  it('groups removed chapters and removed topics', () => {
    const html = deletedSyllabusPage({
      rows: [
        row({
          id: 'r1',
          year: 2019,
          meta: {
            old_chapter: 'Solid State',
            old_class: 12,
            old_chapter_removed: true,
            syllabus_change: 'removed_2024',
          },
          subject: 'Chemistry',
          stem: 'Packing fraction of fcc',
        }),
        row({
          id: 't1',
          year: 2021,
          meta: { old_chapter: 'Waves', syllabus_change: 'removed_2024' },
          subject: 'Physics',
          stem: 'Doppler effect question',
        }),
      ],
      sources: [
        { label: 'NMC notice', href: 'https://www.nmc.org.in/x.pdf', date: '1 January 2024' },
      ],
      checked: '19 December 2026',
      summary: 'NMC revised the syllabus.',
    });
    expect(html).toContain(
      '<td>Solid State</td><td>Chemistry</td><td>12</td><td>1</td><td>2019</td>',
    );
    expect(html).toContain('<td>Waves</td><td>Physics</td><td>1</td><td>2021</td>');
    expect(html).toContain('Doppler effect question');
  });

  it('serves the pages to signed-out visitors', async () => {
    for (const path of ['/neet/most-repeated-topics', '/neet/biology-diagram-questions']) {
      expect((await call(path)).status).toBe(200);
    }
  });
});
