import { describe, expect, it } from 'vitest';
import { IISER_PAPER, type PaperRow, paperSection, plainText } from '../src/lib/pyq-page';

const row = (n: number, subject: string, extra: Partial<PaperRow> = {}): PaperRow => ({
  question_text: `Question ${n} about $\\mathrm{H_2O}$`,
  options: ['one', 'two', 'three', 'four'],
  correct_index: 1,
  explanation: `Because **${n}** < 5`,
  subject_name: subject,
  image_url: null,
  column_a: null,
  column_b: null,
  metadata: { source_question_number: n, exam_date: '2024-05-05' },
  ...extra,
});

describe('past-paper page HTML', () => {
  it('turns math into readable text', () => {
    expect(plainText('$\\mathrm{H_2O}$ and $\\frac{1}{2}mv^{2}$')).toBe('H2O and (1)/(2)mv^2');
    expect(plainText('$\\Delta G = -nFE^\\circ$, $10^{-3}\\,\\text{mol}$')).toBe(
      'Δ G = -nFE^°, 10^-3 mol',
    );
    expect(plainText('$\\ce{N2 + 3H2 \\rightleftharpoons 2NH3}$')).toBe('N2 + 3H2 ⇌ 2NH3');
  });

  it('lists every question, with answers only for the first ones, and escapes HTML', () => {
    const rows = [row(1, 'physics'), row(2, 'physics'), row(3, 'biology')];
    const html = paperSection(2024, rows, 2);
    expect(html).toContain('NEET 2024 question paper with answers');
    expect(html).toContain('NEET 2024 was held on 5 May 2024.');
    expect(html).toContain('<h3>Physics</h3>');
    expect(html).toContain('<h3>Biology</h3>');
    expect(html).toContain('Question 3 about H2O');
    expect(html.match(/<strong>Answer:<\/strong>/g)).toHaveLength(2);
    expect(html).toContain('(B) two');
    expect(html).toContain('Because 1 &lt; 5');
    expect(html).not.toContain('Because 3');
  });

  it('is empty for a year without questions', () => {
    expect(paperSection(2011, [], 10)).toBe('');
  });
});

describe('past-paper page text', () => {
  it('keeps labels single and reads arrows and ε', () => {
    expect(plainText('$X \\xrightarrow{\\alpha} Y$')).toBe('X →(α) Y');
    expect(plainText('$\\frac{1}{4\\pi\\in_0}$')).toBe('(1)/(4πε0)');
    const html = paperSection(
      2024,
      [
        {
          question_text: 'Match',
          options: ['a', 'b'],
          correct_index: 0,
          explanation: null,
          subject_name: 'physics',
          image_url: null,
          column_a: ['A. one', 'B. two'],
          column_b: ['I. 1', 'II. 2'],
          metadata: {},
        },
      ],
      0,
    );
    expect(html).toContain('List I: A. one; B. two');
    expect(html).toContain('List II: I. 1; II. 2');
  });

  it('names the exam and links to its own year page', () => {
    const html = paperSection(2023, [row(1, 'Mathematics')], 1, IISER_PAPER);
    expect(html).toContain('IISER IAT 2023 question paper with answers');
    expect(html).toContain('href="/iiser/pyq/2023"');
    expect(html).not.toContain('NEET');
  });
});
