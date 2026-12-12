import { DEFAULT_PAPER_BRANDING, DEFAULT_PAPER_LAYOUT } from '@kiwiteach/shared';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  QuestionSheet,
  SchemeSheet,
  type SheetContext,
} from '../../class-tests/print/paper-sheets';
import { parseDescriptive } from './parse-skills';
import { classValue, linesFor, timeValue, writtenLayout, writtenSheet } from './written-sheet';

const LIGHT = `# Light: Reflection and Refraction
Class: 10 | Subject: Science | Time: 90 min
## Section A: Short answer questions
1. [2] State the two laws of reflection of light.
Answer: Incident ray, reflected ray and normal lie in one plane (1); angle of incidence equals angle of reflection (1)
2. [2] Write the formula $\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}$ and name each term.
Answer: Mirror formula (1); terms (1)
## Section B: Long answer questions
3. [5] Draw a ray diagram for a convex lens with the object between F and 2F.
Answer: Diagram (3); nature of image (2)`;

describe('written paper on the printed sheet', () => {
  const paper = parseDescriptive(LIGHT);
  const { set, marks } = writtenSheet(paper);

  it('turns questions into option-less printable questions with marks and sections', () => {
    expect(set.questions).toHaveLength(3);
    expect(set.questions.every((q) => q.options.length === 0 && q.correctIndex === null)).toBe(
      true,
    );
    expect(set.questions.map((q) => q.chapterName)).toEqual([
      'Section A: Short answer questions',
      'Section A: Short answer questions',
      'Section B: Long answer questions',
    ]);
    expect(Object.values(marks)).toEqual([2, 2, 5]);
    expect(set.questions[0]?.explanation).toContain('angle of incidence');
  });

  it('starts from one column, no cover, the header the assistant wrote', () => {
    const base = { ...DEFAULT_PAPER_LAYOUT, columns: 2 as const, coverPage: true, fontSize: 12 };
    const layout = writtenLayout(paper, paper.title, base);
    expect(layout).toMatchObject({
      columns: 1,
      coverPage: false,
      omrSheet: false,
      sections: 'chapter',
      fontSize: 12,
      examName: 'Light: Reflection and Refraction',
      className: '10',
      duration: '90 min',
      maxMarks: '9',
    });
    expect(writtenLayout(parseDescriptive('1. [2] Why?'), 'T').sections).toBe('none');
  });

  it('reads class and time the way teachers write them, and leaves room by marks', () => {
    expect(classValue('Class 10')).toBe('10');
    expect(classValue('X')).toBe('X');
    expect(timeValue('45')).toBe('45 min');
    expect(timeValue('1 hour')).toBe('1 hour');
    expect(linesFor(2, 4)).toBe(4);
    expect(linesFor(5, 4)).toBe(10);
    expect(linesFor(null, 4)).toBe(4);
    expect(linesFor(5, 0)).toBe(0);
  });

  it('prints marks, sections, answer lines and the marking scheme page', () => {
    const layout = writtenLayout(paper, paper.title);
    const ctx: SheetContext = {
      layout,
      branding: DEFAULT_PAPER_BRANDING,
      schoolName: 'Green Valley School',
      logo: null,
      examName: layout.examName,
      set,
      meta: {},
      written: {
        marks: (id) => ({ marks: marks[id] ?? null, lines: linesFor(marks[id], 4) }),
        text: (s) => s,
        subject: 'Science',
        instructions: ['Write neatly.'],
      },
    };
    const html = renderToStaticMarkup(createElement(QuestionSheet, { ctx }));
    expect(html).toContain('Green Valley School');
    expect(html).toContain('Subject: Science');
    expect(html).toContain('Max. marks: 9');
    expect(html).toContain('Section B: Long answer questions');
    expect(html).toContain('[5]');
    expect(html).toContain('Write neatly.');
    expect(html).not.toContain('(A)');
    // 4 + 4 + 10 ruled lines.
    expect(html.match(/border-b-\[0\.5pt\]"/g)?.length).toBe(18);
    const key = renderToStaticMarkup(createElement(SchemeSheet, { ctx }));
    expect(key).toContain('Marking scheme · Light: Reflection and Refraction');
    expect(key).toContain('Diagram (3); nature of image (2)');
  });
});
