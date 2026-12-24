import {
  normalizeOptionImageUrls,
  type OptionImageUrlMap,
} from '@kiwiteach/questions/option-images';
import type { Question } from '../../types';
import { markQuestion, type PaperAnswers } from './examMarks';

/** Helpers and constants shared by the online exam session (InteractiveQuizSession). */

export type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'marked_answered'
  // After submit, while reviewing answers:
  | 'correct'
  | 'partial'
  | 'wrong'
  | 'skipped';

/** Palette button and legend colours for each status. */
export const STATUS_STYLE: Record<
  QuestionStatus,
  { button: string; swatch: string; label: string }
> = {
  not_visited: {
    button: 'rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400',
    swatch: 'rounded-sm border border-zinc-300 bg-white',
    label: 'Not visited',
  },
  not_answered: {
    button: 'rounded-lg border border-rose-200 bg-rose-50 text-rose-700',
    swatch: 'rounded-sm border border-rose-300 bg-rose-100',
    label: 'Not answered',
  },
  answered: {
    button: 'rounded-lg border border-emerald-600 bg-emerald-600 text-white',
    swatch: 'rounded-sm bg-emerald-600',
    label: 'Answered',
  },
  marked: {
    button: 'rounded-full border border-violet-300 bg-violet-100 text-violet-800',
    swatch: 'rounded-full border border-violet-300 bg-violet-100',
    label: 'Marked',
  },
  marked_answered: {
    button: 'rounded-full border border-violet-600 bg-violet-600 text-white',
    swatch: 'rounded-full bg-violet-600',
    label: 'Answered, marked',
  },
  correct: {
    button: 'rounded-lg border border-emerald-600 bg-emerald-600 text-white',
    swatch: 'rounded-sm bg-emerald-600',
    label: 'Correct',
  },
  partial: {
    button: 'rounded-lg border border-amber-500 bg-amber-500 text-white',
    swatch: 'rounded-sm bg-amber-500',
    label: 'Partly correct',
  },
  wrong: {
    button: 'rounded-lg border border-rose-600 bg-rose-600 text-white',
    swatch: 'rounded-sm bg-rose-600',
    label: 'Wrong',
  },
  skipped: {
    button: 'rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400',
    swatch: 'rounded-sm border border-zinc-300 bg-white',
    label: 'Not answered',
  },
};

/** One subject's result after submit. */
export interface SectionResult {
  label: string;
  total: number;
  correct: number;
  /** Some marks, not all (several correct options, a grid marked by row). */
  partial: number;
  wrong: number;
  skipped: number;
  marks: number;
  max: number;
}

/** Results per section, in paper order. */
export function sectionResults(
  questions: Question[],
  answers: Record<number, number>,
  paperAnswers: PaperAnswers = {},
): SectionResult[] {
  const out: SectionResult[] = [];
  questions.forEach((q, idx) => {
    const label = resolveExamSectionLabel(q);
    let row = out.find((r) => r.label === label);
    if (!row) {
      row = { label, total: 0, correct: 0, partial: 0, wrong: 0, skipped: 0, marks: 0, max: 0 };
      out.push(row);
    }
    row.total += 1;
    const mark = markQuestion(q, answers[idx], paperAnswers[idx]);
    row.marks += mark.marks;
    row.max += mark.max;
    if (mark.state === 'correct') row.correct += 1;
    else if (mark.state === 'partial') row.partial += 1;
    else if (mark.state === 'wrong') row.wrong += 1;
    else row.skipped += 1;
  });
  return out;
}

export const INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT = 3;
/** Debounce before persisting answer changes to the server (reduces RPC volume at scale). */
export const AUTOSAVE_DEBOUNCE_MS = 4000;
/** Periodic autosave while an attempt is in progress. */
export const AUTOSAVE_INTERVAL_MS = 45000;

export const alpha = (n: number) => String.fromCharCode(65 + n);

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = Math.imul(1664525, state) + 1013904223;
    return (state >>> 0) / 4294967296;
  };
}

export function shuffleIndexes(length: number, seed: string): number[] {
  const order = Array.from({ length }, (_, idx) => idx);
  const random = seededRandom(hashSeed(seed));
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function reorderOptionImageUrls(
  raw: unknown,
  optionOrder: number[],
): OptionImageUrlMap | null {
  const original = normalizeOptionImageUrls(raw);
  const mapped = optionOrder.reduce<OptionImageUrlMap>((acc, originalIdx, displayIdx) => {
    const url = original[String(originalIdx)];
    if (url) acc[String(displayIdx)] = url;
    return acc;
  }, {});
  return Object.keys(mapped).length > 0 ? mapped : null;
}

export function resolveExamSectionLabel(question: Question): string {
  const subject = (question.sourceSubjectName || '').trim();
  if (/biology/i.test(subject) && question.sourceBiologyBranch) {
    return question.sourceBiologyBranch === 'botany' ? 'Botany' : 'Zoology';
  }
  return subject || 'General';
}

export type AutosaveState = 'idle' | 'saving' | 'saved' | 'error';
export type ConnectionState = 'online' | 'offline' | 'syncing' | 'saved-local';
/** An event logged with a draft save (integrity warnings, reconnects, exam start). */
export type ExamEvent = Record<string, unknown>;

export const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};
