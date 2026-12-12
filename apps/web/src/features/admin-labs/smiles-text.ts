/**
 * Question text with chemical structures in it, as the old app wrote them:
 * "Which is more acidic: [SMILES:Oc1ccccc1] or …". Splits the text into
 * plain parts (rendered like any question text) and SMILES parts. SMILES
 * has its own [brackets] (e.g. [N+]), so the closing one is found by depth.
 */

export type TextPart = { kind: 'text'; text: string } | { kind: 'smiles'; smiles: string };

const OPEN = '[SMILES:';

/** Index of the "]" closing the tag whose content starts at `from`, or -1. */
function closing(text: string, from: number): number {
  let depth = 1;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (ch === '[') depth += 1;
    else if (ch === ']' && --depth === 0) return i;
    else if (ch === ' ' || ch === '\n') return -1;
  }
  return -1;
}

export function splitSmiles(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  let at = text.indexOf(OPEN);
  while (at !== -1) {
    const start = at + OPEN.length;
    const end = closing(text, start);
    if (end > start) {
      if (at > last) parts.push({ kind: 'text', text: text.slice(last, at) });
      parts.push({ kind: 'smiles', smiles: text.slice(start, end) });
      last = end + 1;
    }
    at = text.indexOf(OPEN, end > start ? end + 1 : start);
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}
