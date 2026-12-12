import { DRAWN_FORMATS } from '@kiwiteach/shared';

/** The blocks the app draws from an answer: a fenced block in one of these languages. */
export type MadeKind = (typeof DRAWN_FORMATS)[number];
export const MADE_KINDS: readonly MadeKind[] = DRAWN_FORMATS;

/** A fence language as models write it ("Slides", "mind-map", "flash_cards") to the kind it draws. */
export function madeKindOf(info: string): MadeKind | null {
  return kindOf(info) ?? kindOf(info.trim().split(/\s+/)[0] ?? '');
}

/** Fence names that say nothing about the content (or none at all). */
const PLAIN = new Set(['', 'text', 'txt', 'plain', 'plaintext', 'markdown', 'md']);

/**
 * The kind a fenced block draws: by its language, or, when the model left the
 * language off ("```" or "```text"), by its shape. Only shapes no ordinary
 * code block has are read this way.
 */
export function madeKindOfBlock(info: string, body: string): MadeKind | null {
  const named = madeKindOf(info);
  if (named || !PLAIN.has(info.trim().toLowerCase())) return named;
  return kindByShape(body);
}

function kindByShape(body: string): MadeKind | null {
  const count = (re: RegExp) => body.match(re)?.length ?? 0;
  if (count(/^\s*\d+\.\s*\[\d+\]/gm) >= 2 && count(/^\s*Answer:/gim) >= 1) return 'descriptive';
  if (/^##\s*Objectives/im.test(body) && /^##\s*Activities/im.test(body)) return 'lessonplan';
  if (count(/^\s*Q:/gm) >= 2 && count(/^\s*A:/gm) >= 2) return 'flashcards';
  if (count(/^---\s*$/gm) >= 2 && count(/^#\s+\S/gm) >= 3) return 'slides';
  return null;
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
      const kind = madeKindOfBlock(m[1] ?? '', m[2] ?? '');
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
