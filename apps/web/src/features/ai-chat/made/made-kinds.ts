import { DRAWN_FORMATS } from '@kiwiteach/shared';

/** The blocks the app draws from an answer: a fenced block in one of these languages. */
export type MadeKind = (typeof DRAWN_FORMATS)[number];
export const MADE_KINDS: readonly MadeKind[] = DRAWN_FORMATS;

/** A fence language as models write it ("Slides", "mind-map", "flash_cards") to the kind it draws. */
export function madeKindOf(info: string): MadeKind | null {
  return kindOf(info) ?? kindOf(info.trim().split(/\s+/)[0] ?? '');
}

function kindOf(lang: string): MadeKind | null {
  const l = lang.toLowerCase().replace(/[\s_-]/g, '');
  if (l === 'slides' || l === 'slide') return 'slides';
  if (l === 'mindmap') return 'mindmap';
  if (l === 'flashcards' || l === 'flashcard') return 'flashcards';
  if (l === 'lessonplan') return 'lessonplan';
  if (l === 'descriptive' || l === 'descriptivepaper') return 'descriptive';
  return null;
}

/** The last block of each kind in the chat's answers, newest wins. */
export function latestMade(answers: string[]): Record<MadeKind, string | null> {
  const found = Object.fromEntries(MADE_KINDS.map((k) => [k, null])) as Record<
    MadeKind,
    string | null
  >;
  const fence = /```([^\n`]*)\n([\s\S]*?)(?:```|$)/g;
  for (const text of answers) {
    for (const m of text.matchAll(fence)) {
      const kind = madeKindOf(m[1] ?? '');
      if (kind) found[kind] = m[2] ?? '';
    }
  }
  return found;
}

/** The kind of block an answer made, if any (the first in MADE_KINDS order). */
export function madeIn(answer: string): MadeKind | null {
  const made = latestMade([answer]);
  return MADE_KINDS.find((k) => made[k] !== null) ?? null;
}
