import { DEFAULT_PAPER_LAYOUT, type PaperLayout, type PrintQuestion } from '@kiwiteach/shared';
import type { PrintSet } from '../../class-tests/print/paper-model';
import type { WrittenPaper } from './parse-skills';

/**
 * A descriptive paper the assistant wrote, as the class-test printed paper
 * draws it (class-tests/print). The old School Agent did the same: its
 * descriptive questions went into the ordinary paper preview, one column,
 * no cover page, with marks against each question and ruled answer lines.
 */

export interface WrittenSheet {
  set: PrintSet;
  /** Marks by question id. */
  marks: Record<string, number | null>;
}

const MINUTES_ONLY = /^\d{1,3}$/;

/** "10", "Class 10" or "X" as the header's class: without a repeated "Class". */
export const classValue = (raw: string) => raw.replace(/^class\s*[:-]?\s*/i, '').trim();

/** "45" becomes "45 min"; anything else stays as written. */
export const timeValue = (raw: string) => {
  const s = raw.trim();
  return MINUTES_ONLY.test(s) ? `${s} min` : s;
};

/** The questions as printable questions: no options, the marking scheme as the explanation. */
export function writtenSheet(paper: WrittenPaper): WrittenSheet {
  const questions: PrintQuestion[] = [];
  const marks: Record<string, number | null> = {};
  paper.sections.forEach((section, s) => {
    for (const q of section.questions) {
      const id = `w${s}-${q.n}`;
      marks[id] = q.marks;
      questions.push({
        id,
        chapterId: '',
        kind: 'other',
        difficulty: null,
        questionText: q.text,
        options: [],
        correctIndex: null,
        explanation: q.answer || null,
        topicTag: null,
        figureUrl: null,
        stemImageUrls: {},
        optionImageUrls: {},
        figureLayout: '',
        columnA: null,
        columnB: null,
        // Sections A and B print as the sheet's section headings.
        chapterName: section.title || null,
        subjectName: null,
      });
    }
  });
  return { set: { setCode: null, questions, shuffledOptions: false }, marks };
}

/**
 * The layout a descriptive paper starts with: the school's own fonts and
 * margins, then one column, no cover, no OMR sheet, sections from the paper,
 * and the header from what the assistant wrote.
 */
export function writtenLayout(
  paper: WrittenPaper,
  title: string,
  base: PaperLayout = DEFAULT_PAPER_LAYOUT,
): PaperLayout {
  const titled = paper.sections.some((s) => s.title);
  return {
    ...base,
    columns: 1,
    coverPage: false,
    coverChapters: false,
    omrSheet: false,
    gridView: false,
    sourceFigure: false,
    showMarks: false,
    showTopic: false,
    showChapter: false,
    showDifficulty: false,
    showTime: false,
    showRating: false,
    sections: titled ? 'chapter' : 'none',
    answerKey: false,
    explanations: true,
    answerLines: base.answerLines > 0 ? base.answerLines : 4,
    examName: title.slice(0, 200),
    className: classValue(paper.className).slice(0, 100),
    duration: timeValue(paper.time).slice(0, 60),
    maxMarks: paper.totalMarks > 0 ? String(paper.totalMarks) : '',
    date: '',
  };
}

/**
 * Ruled lines under a question: the layout's number for a short answer
 * (2 marks or less), more for longer ones, as a printed paper leaves room.
 */
export function linesFor(marks: number | null | undefined, perShort: number): number {
  if (perShort <= 0) return 0;
  const m = marks && marks > 0 ? marks : 2;
  return Math.min(20, Math.max(perShort, Math.round((perShort * m) / 2)));
}
