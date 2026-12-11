import {
  normalizeOptionImageUrls,
  type OptionImageUrlMap,
} from '@kiwiteach/questions/option-images';
import type { Question } from '../../types';

/** Helpers and constants shared by the online exam session (InteractiveQuizSession). */

export type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'marked_answered';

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
