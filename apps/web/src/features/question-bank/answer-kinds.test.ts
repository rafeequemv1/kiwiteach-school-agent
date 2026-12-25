import {
  type BankQuestion,
  DEFAULT_PAPER_BRANDING,
  DEFAULT_PAPER_LAYOUT,
  type PrintQuestion,
  type QuestionTableRow,
} from '@kiwiteach/shared';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { printHtml } from '../admin/question-table/table-print';
import { PaperQuestionView } from '../class-tests/print/paper-question';
import { AnswerKeySheet, CoverSheet } from '../class-tests/print/paper-sheets';
import { correctionOf, questionDraftOf } from '../review/question-fields';
import { flipSign, isGiven, rightOptions, toggled, typed } from './answer-value';
import { QuestionCard } from './question-card';

/** Questions answered with a number or several options, on screen and on paper. */

const base: BankQuestion = {
  id: 'q',
  chapterId: 'c',
  kind: 'mcq',
  difficulty: 'Easy',
  questionText: 'Stem words',
  options: ['one', 'two', 'three', 'four'],
  correctIndex: 1,
  explanation: null,
  topicTag: null,
  figureUrl: null,
  stemImageUrls: {},
  optionImageUrls: {},
  figureLayout: 'auto',
  columnA: null,
  columnB: null,
};
const numeric: BankQuestion = {
  ...base,
  id: 'n',
  kind: 'numeric',
  options: [],
  correctIndex: null,
  acceptedNumbers: [[12, 12]],
};
const multi: BankQuestion = {
  ...base,
  id: 'm',
  kind: 'multi',
  correctIndex: null,
  acceptedOptions: [[0, 2]],
  explanation: 'Because words',
  explanationFigure: { url: '/figure.svg', note: 'Note words' },
};
const table: BankQuestion = {
  ...base,
  id: 't',
  matchTable: { head: ['List I', 'List II'], rows: [['mass', 'kg']], after: 'After words' },
};
const print = (q: BankQuestion): PrintQuestion => ({
  ...q,
  subjectName: 'Physics',
  chapterName: 'Units',
});
const card = (question: BankQuestion, over = {}) =>
  renderToStaticMarkup(
    createElement(QuestionCard, { question, number: 1, answers: true, tags: true, ...over }),
  );

describe('the student answer', () => {
  it('reads a typed number, and adds and takes away options', () => {
    expect(typed('−2,5')).toBe('-2.5');
    expect(typed('12a')).toBeUndefined();
    expect(typed('')).toBeNull();
    expect(flipSign(flipSign('3'))).toBe('3');
    expect(toggled(null, 2)).toEqual([2]);
    expect(toggled([2], 0)).toEqual([0, 2]);
    expect(toggled([2], 2)).toBeNull();
    expect([isGiven('-'), isGiven('0'), isGiven(0), isGiven([])]).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(rightOptions({ correctIndex: null, acceptedOptions: [[0], [0, 1]] }, [1, 0])).toEqual([
      0, 1,
    ]);
  });
});

describe('question card', () => {
  it('names the kind and shows a number answer', () => {
    const html = card(numeric);
    expect(html).toContain('Number answer');
    expect(html).toContain('Answer: 12');
    expect(card(numeric, { answers: false })).not.toContain('Answer: 12');
  });

  it('marks every right option', () => {
    expect(card(multi).match(/bg-emerald-500\/10/g)).toHaveLength(2);
    expect(card(multi, { answers: false })).not.toContain('emerald');
  });

  it('asks the student for a number or several options', () => {
    const over = { answers: false, onSelect: vi.fn(), onAnswer: vi.fn() };
    expect(card(numeric, over)).toContain('inputMode="decimal"');
    expect(card(multi, { ...over, selected: [2] }).match(/type="checkbox"/g)).toHaveLength(4);
    expect(card(base, over).match(/type="radio"/g)).toHaveLength(4);
  });

  it('draws a printed table', () => {
    for (const words of ['List II', 'mass', 'After words']) expect(card(table)).toContain(words);
  });
});

describe('printing', () => {
  const ctx = {
    layout: { ...DEFAULT_PAPER_LAYOUT, explanations: true },
    branding: DEFAULT_PAPER_BRANDING,
    schoolName: 'Alpha',
    logo: null,
    examName: 'Test',
    meta: {},
    set: { setCode: null, shuffledOptions: false, questions: [base, numeric, multi].map(print) },
  };
  const paper = (q: BankQuestion) =>
    renderToStaticMarkup(
      createElement(PaperQuestionView, {
        question: print(q),
        number: 1,
        layout: { ...DEFAULT_PAPER_LAYOUT, answerLines: 0 },
      }),
    );

  it('leaves a line for a number, a hint for several options, and a table', () => {
    expect(paper(numeric)).toContain('Answer:');
    expect(paper(numeric)).not.toContain('<ol');
    expect(paper(multi)).toContain('One or more options may be right.');
    expect(paper(table)).toContain('List II');
    for (const q of [numeric, multi]) expect(paper(q)).not.toMatch(/Note words|Because words|12/);
    expect(renderToStaticMarkup(createElement(CoverSheet, { ctx }))).toContain(
      'mark every right option',
    );
  });

  it('prints the key and the explanation with its diagram', () => {
    const html = renderToStaticMarkup(createElement(AnswerKeySheet, { ctx }));
    for (const words of ['(B)', '>12<', '(A, C)', '/figure.svg', 'Note words']) {
      expect(html).toContain(words);
    }
  });

  it('prints the same from the question table', () => {
    vi.stubGlobal('document', { querySelectorAll: () => [] });
    const rows = [numeric, multi, table].map(
      (question) => ({ question, chapterName: 'Units' }) as unknown as QuestionTableRow,
    );
    const options = { answers: true, explanations: true, details: false, figures: true };
    const html = printHtml(rows, options, 'Title');
    for (const words of ['Answer: 12', 'Answer: (A, C)', '/figure.svg', 'Note words', 'List II']) {
      expect(html).toContain(words);
    }
    const plain = printHtml(rows, { ...options, answers: false, explanations: false }, 'Title');
    expect(plain).not.toMatch(/Answer|figure\.svg|class="right"/);
    vi.unstubAllGlobals();
  });
});

describe('editing', () => {
  it('never sends one right option for them', () => {
    for (const q of [numeric, multi]) expect(correctionOf(q, questionDraftOf(q))).toEqual({});
  });
});
