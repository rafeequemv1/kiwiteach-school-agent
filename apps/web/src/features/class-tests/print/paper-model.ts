import {
  applyVariant,
  type PaperLayout,
  type PaperVariant,
  type PrintQuestion,
} from '@kiwiteach/shared';

/** One printed set: its code (none for a test without sets) and its questions in print order. */
export interface PrintSet {
  setCode: string | null;
  questions: PrintQuestion[];
  shuffledOptions: boolean;
}

export interface Section {
  title: string | null;
  /** Question numbers start here (1-based). */
  start: number;
  questions: PrintQuestion[];
}

function sectionKey(q: PrintQuestion, by: PaperLayout['sections']): string {
  if (by === 'subject') return q.subjectName ?? '';
  if (by === 'chapter') return q.chapterName ?? '';
  return '';
}

/**
 * The set's questions, gathered by section when the layout has sections
 * (in the order each section first appears), so the paper, its answer key
 * and its OMR sheet all number questions the same way.
 */
export function buildSet(
  questions: readonly PrintQuestion[],
  variant: PaperVariant | undefined,
  layout: PaperLayout,
): PrintSet {
  const ordered = applyVariant(questions, variant);
  const keys: string[] = [];
  for (const q of ordered) {
    const key = sectionKey(q, layout.sections);
    if (!keys.includes(key)) keys.push(key);
  }
  const grouped = keys.flatMap((k) => ordered.filter((q) => sectionKey(q, layout.sections) === k));
  return {
    setCode: variant?.setCode ?? null,
    questions: grouped,
    shuffledOptions: Object.keys(variant?.optionOrders ?? {}).length > 0,
  };
}

export function sections(set: PrintSet, layout: PaperLayout): Section[] {
  const out: Section[] = [];
  set.questions.forEach((q, i) => {
    const key = sectionKey(q, layout.sections);
    const last = out.at(-1);
    if (last && sectionKey(last.questions[0] as PrintQuestion, layout.sections) === key) {
      last.questions.push(q);
    } else {
      out.push({
        title: layout.sections === 'none' ? null : key || null,
        start: i + 1,
        questions: [q],
      });
    }
  });
  return out;
}

/** The header's max marks: what the teacher typed, or questions times marks each. */
export function maxMarks(layout: PaperLayout, count: number): string {
  return layout.maxMarks || String(count * layout.marksPerQuestion);
}
