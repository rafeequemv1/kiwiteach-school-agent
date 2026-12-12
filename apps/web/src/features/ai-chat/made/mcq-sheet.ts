import {
  type CreateAiMcqTestBody,
  DEFAULT_PAPER_LAYOUT,
  type PaperLayout,
  type PrintQuestion,
} from '@kiwiteach/shared';
import type * as z from 'zod';
import type { PrintSet } from '../../class-tests/print/paper-model';
import type { McqPaper } from './mcq-parse';
import { classValue, timeValue } from './written-sheet';

/**
 * An MCQ paper the assistant wrote, as the class-test printed paper draws it
 * (class-tests/print): two columns, options in a 2 x 2 grid when short, the
 * paper's sections as headings and its answers on the answer key page.
 */

/** The questions as printable questions, ids "m<section>-<n>". */
export function mcqSet(paper: McqPaper, answers: Record<string, number | null> = {}): PrintSet {
  const questions: PrintQuestion[] = [];
  paper.sections.forEach((section, s) => {
    section.questions.forEach((q, i) => {
      const id = mcqId(s, i);
      questions.push({
        id,
        chapterId: '',
        kind: 'mcq',
        difficulty: null,
        questionText: q.text,
        options: q.options,
        correctIndex: id in answers ? (answers[id] ?? null) : q.answer,
        explanation: q.explanation || null,
        topicTag: null,
        figureUrl: null,
        stemImageUrls: {},
        optionImageUrls: {},
        figureLayout: '',
        columnA: null,
        columnB: null,
        chapterName: section.title || null,
        subjectName: null,
      });
    });
  });
  return { setCode: null, questions, shuffledOptions: false };
}

export const mcqId = (section: number, index: number) => `m${section}-${index}`;

/** "10", "10 marks" or "Max Marks: 10" as the header's marks. */
const marksValue = (raw: string) => raw.replace(/\s*marks?$/i, '').trim();

/**
 * The layout an MCQ paper starts with: the school's own fonts and margins,
 * two columns, no cover or OMR sheet, sections when the paper has them, one
 * mark a question, and the header from what the assistant wrote.
 */
export function mcqLayout(
  paper: McqPaper,
  title: string,
  base: PaperLayout = DEFAULT_PAPER_LAYOUT,
): PaperLayout {
  return {
    ...base,
    columns: 2,
    coverPage: false,
    coverChapters: false,
    omrSheet: false,
    gridView: false,
    sourceFigure: false,
    showTopic: false,
    showChapter: false,
    showDifficulty: false,
    showTime: false,
    showRating: false,
    sections: paper.sections.some((s) => s.title) ? 'chapter' : 'none',
    marksPerQuestion: 1,
    answerKey: false,
    explanations: true,
    examName: title.slice(0, 200),
    className: classValue(paper.className).slice(0, 100),
    duration: timeValue(paper.time).slice(0, 60),
    maxMarks: marksValue(paper.marks).slice(0, 20),
  };
}

type Body = z.input<typeof CreateAiMcqTestBody>;

/** The paper as a new class test: its header, columns, instructions and questions. */
export function mcqTestBody(
  set: PrintSet,
  layout: PaperLayout,
  header: { name: string; subject: string; instructions: string[] },
): Body {
  return {
    name: header.name.trim().slice(0, 200) || 'MCQ paper',
    subject: header.subject.trim().slice(0, 200),
    className: layout.className.slice(0, 100),
    duration: layout.duration.slice(0, 60),
    maxMarks: layout.maxMarks.slice(0, 20),
    instructions: header.instructions.join('\n').slice(0, 2000),
    columns: layout.columns,
    questions: set.questions.slice(0, 100).map((q) => ({
      text: q.questionText.slice(0, 20000) || '—',
      options: q.options.slice(0, 6).map((o) => o.slice(0, 5000) || '—'),
      correctIndex:
        q.correctIndex !== null && q.correctIndex < Math.min(6, q.options.length)
          ? q.correctIndex
          : null,
      ...(q.explanation ? { explanation: q.explanation.slice(0, 20000) } : {}),
    })),
  };
}
