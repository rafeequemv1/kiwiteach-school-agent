/**
 * A small Markdown reader for chat answers. It returns plain data that
 * chat-markdown.tsx turns into React elements, so model output never becomes
 * raw HTML. Maths is kept whole for the KaTeX renderer, which escapes it.
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'math'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'cite'; n: number };

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'code'; text: string; lang: string }
  | { kind: 'math'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] }
  | { kind: 'rule' };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (trimmed === '') {
      i++;
      continue;
    }
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      const body: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```'))
        body.push(lines[i++] ?? '');
      i++;
      blocks.push({ kind: 'code', text: body.join('\n'), lang });
      continue;
    }
    if (trimmed.startsWith('$$')) {
      const rest = trimmed.slice(2);
      if (rest.endsWith('$$') && rest.length > 2) {
        blocks.push({ kind: 'math', text: rest.slice(0, -2).trim() });
        i++;
        continue;
      }
      const body = [rest];
      i++;
      while (i < lines.length && !(lines[i] ?? '').includes('$$')) body.push(lines[i++] ?? '');
      if (i < lines.length) body.push((lines[i++] ?? '').split('$$')[0] ?? '');
      blocks.push({ kind: 'math', text: body.join('\n').trim() });
      continue;
    }
    const heading = HEADING.exec(trimmed);
    if (heading) {
      const level = Math.min(3, heading[1]?.length ?? 1) as 1 | 2 | 3;
      blocks.push({ kind: 'heading', level, text: heading[2] ?? '' });
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'rule' });
      i++;
      continue;
    }
    if (trimmed.includes('|') && TABLE_DIVIDER.test(lines[i + 1] ?? '')) {
      const header = cells(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim() !== '') {
        rows.push(cells(lines[i++] ?? ''));
      }
      blocks.push({ kind: 'table', header, rows });
      continue;
    }
    if (trimmed.startsWith('>')) {
      const body: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
        body.push((lines[i++] ?? '').trim().replace(/^>\s?/, ''));
      }
      blocks.push({ kind: 'quote', text: body.join('\n') });
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    if (bullet || numbered) {
      const ordered = !bullet;
      const items: string[] = [];
      const start = numbered ? Number(numbered[1]) : 1;
      while (i < lines.length) {
        const l = lines[i] ?? '';
        const m = ordered ? NUMBERED.exec(l) : BULLET.exec(l);
        if (m) {
          items.push((ordered ? m[2] : m[1]) ?? '');
        } else if (l.trim() !== '' && /^\s{2,}/.test(l) && items.length > 0) {
          items[items.length - 1] += `\n${l.trim()}`;
        } else break;
        i++;
      }
      blocks.push({ kind: 'list', ordered, start, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length) {
      const l = lines[i] ?? '';
      const t = l.trim();
      if (
        t === '' ||
        t.startsWith('```') ||
        t.startsWith('$$') ||
        HEADING.test(t) ||
        BULLET.test(l) ||
        NUMBERED.test(l) ||
        t.startsWith('>')
      ) {
        break;
      }
      para.push(t);
      i++;
    }
    blocks.push({ kind: 'paragraph', text: para.join('\n') });
  }
  return blocks;
}

/** Maths, code spans and citations first, so their contents are not read as emphasis. */
const ATOMS =
  /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|`[^`\n]+`|\[C(\d{1,2})\])/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(ATOMS)) {
    const at = m.index ?? 0;
    if (at > last) out.push(...emphasis(text.slice(last, at)));
    const token = m[0];
    if (m[2]) out.push({ kind: 'cite', n: Number(m[2]) });
    else if (token.startsWith('`')) out.push({ kind: 'code', text: token.slice(1, -1) });
    else out.push({ kind: 'math', text: token });
    last = at + token.length;
  }
  if (last < text.length) out.push(...emphasis(text.slice(last)));
  return out;
}

function emphasis(text: string): Inline[] {
  const out: Inline[] = [];
  const re =
    /\*\*([^*]+?)\*\*|__([^_]+?)__|\*([^*\s][^*]*?)\*|(?<![A-Za-z0-9])_([^_\s][^_]*?)_(?![A-Za-z0-9])/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: 'text', text: text.slice(last, at) });
    const strong = m[1] ?? m[2];
    if (strong !== undefined) out.push({ kind: 'strong', children: emphasis(strong) });
    else out.push({ kind: 'em', children: emphasis(m[3] ?? m[4] ?? '') });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}
