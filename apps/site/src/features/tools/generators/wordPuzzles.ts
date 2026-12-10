import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';
import { seededRandom } from './random';
import { lines } from './textLines';

/* --------------------------------------------------------------- Word search --------------------------------------------------------------- */

export type WordSearchInput = {
  title: string;
  words: string;
  size: number;
  diagonal: boolean;
  backwards: boolean;
  includeAnswerKey: boolean;
  seed: number;
};

export function defaultWordSearchInput(): WordSearchInput {
  return {
    title: 'Parts of a Plant',
    words: 'root\nstem\nleaf\nflower\nseed\nfruit\npetal\npollen\nbud\nbark\nbranch\nthorn',
    size: 12,
    diagonal: true,
    backwards: false,
    includeAnswerKey: true,
    seed: 7,
  };
}

export type WordSearchResult = {
  grid: string[][];
  answer: boolean[][];
  placed: string[];
  skipped: string[];
};

export function wordSearchWords(raw: string): string[] {
  const seen = new Set<string>();
  return lines(raw)
    .map((w) => w.toUpperCase().replace(/[^A-Z]/g, ''))
    .filter((w) => w.length >= 2 && !seen.has(w) && seen.add(w));
}

export function makeWordSearch(input: WordSearchInput): WordSearchResult {
  const n = Math.max(6, Math.min(20, Math.floor(input.size)));
  const rnd = seededRandom(input.seed);
  const grid: string[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => ''));
  const answer: boolean[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => false),
  );
  const dirs: Array<[number, number]> = [
    [0, 1],
    [1, 0],
  ];
  if (input.diagonal) dirs.push([1, 1], [-1, 1]);
  if (input.backwards) dirs.push(...dirs.map(([a, b]) => [-a, -b] as [number, number]));
  const words = wordSearchWords(input.words).sort((a, b) => b.length - a.length);
  const placed: string[] = [];
  const skipped: string[] = [];
  for (const w of words) {
    let ok = false;
    if (w.length <= n) {
      for (let attempt = 0; attempt < 300 && !ok; attempt += 1) {
        const [dr, dc] = dirs[Math.floor(rnd() * dirs.length)];
        const r0 = Math.floor(rnd() * n);
        const c0 = Math.floor(rnd() * n);
        const r1 = r0 + dr * (w.length - 1);
        const c1 = c0 + dc * (w.length - 1);
        if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
        let fits = true;
        for (let i = 0; i < w.length && fits; i += 1) {
          const ch = grid[r0 + dr * i][c0 + dc * i];
          if (ch && ch !== w[i]) fits = false;
        }
        if (!fits) continue;
        for (let i = 0; i < w.length; i += 1) {
          grid[r0 + dr * i][c0 + dc * i] = w[i];
          answer[r0 + dr * i][c0 + dc * i] = true;
        }
        ok = true;
      }
    }
    if (ok) placed.push(w);
    else skipped.push(w);
  }
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < n; r += 1)
    for (let c = 0; c < n; c += 1) if (!grid[r][c]) grid[r][c] = ABC[Math.floor(rnd() * 26)];
  return { grid, answer, placed, skipped };
}

export function buildWordSearch(input: WordSearchInput): ToolDoc {
  const res = makeWordSearch(input);
  const n = res.grid.length;
  const cell = Math.min(12, 170 / n);
  const font = n > 15 ? 10 : 12;
  const title = input.title.trim() || 'Word Search';
  const blocks: ToolBlock[] = [
    { t: 'title', text: title },
    {
      t: 'fields',
      items: [
        ['Name', ''],
        ['Date', ''],
      ],
    },
    {
      t: 'p',
      text: `Find ${res.placed.length} words. They go ${[
        'across',
        'down',
        input.diagonal ? 'diagonally' : '',
      ]
        .filter(Boolean)
        .join(', ')}${input.backwards ? ', and some are backwards' : ''}.`,
      italic: true,
    },
    { t: 'grid', cells: res.grid, cellMm: cell, fontPt: font },
    { t: 'h', text: 'Words to find' },
    { t: 'p', text: [...res.placed].sort().join('   ') },
  ];
  if (res.skipped.length)
    blocks.push({
      t: 'note',
      text: `Did not fit (make the grid bigger or the words shorter): ${res.skipped.join(', ')}`,
    });
  if (input.includeAnswerKey)
    blocks.push(
      { t: 'break' },
      { t: 'title', text: `${title}: Answer Key` },
      { t: 'grid', cells: res.grid, shade: res.answer, cellMm: cell, fontPt: font },
    );
  return { filename: safeFilename(title, 'word-search'), blocks };
}

/* --------------------------------------------------------------- Crossword --------------------------------------------------------------- */

export type CrosswordInput = { title: string; entries: string; includeAnswerKey: boolean };

export function defaultCrosswordInput(): CrosswordInput {
  return {
    title: 'States of Matter',
    entries: [
      'solid - Has a fixed shape and volume',
      'liquid - Takes the shape of its container',
      'gas - Spreads out to fill any space',
      'melting - Solid changing into liquid',
      'freezing - Liquid changing into solid',
      'evaporation - Liquid changing into gas at the surface',
      'condensation - Gas changing into liquid',
      'particles - Tiny bits that make up all matter',
    ].join('\n'),
    includeAnswerKey: true,
  };
}

export type CrosswordEntry = { word: string; clue: string };

/** One entry per line: "word - clue" (also accepts ":", tab or "|"). */
export function parseCrossword(raw: string): CrosswordEntry[] {
  const seen = new Set<string>();
  const out: CrosswordEntry[] = [];
  for (const ln of lines(raw)) {
    const m = ln.match(/^(.+?)\s*(?:\s-\s|\t|\||:)\s*(.+)$/);
    const word = (m ? m[1] : ln).toUpperCase().replace(/[^A-Z]/g, '');
    if (word.length < 2 || seen.has(word)) continue;
    seen.add(word);
    out.push({ word, clue: m ? m[2].trim() : '' });
  }
  return out;
}

type Placed = { word: string; clue: string; r: number; c: number; across: boolean };

export function layoutCrossword(entries: CrosswordEntry[]): {
  placed: Placed[];
  skipped: string[];
} {
  const S = 60;
  const g: string[][] = Array.from({ length: S }, () => Array.from({ length: S }, () => ''));
  const at = (r: number, c: number) => (r >= 0 && c >= 0 && r < S && c < S ? g[r][c] : '');
  const placed: Placed[] = [];
  const skipped: string[] = [];
  const order = [...entries].sort((a, b) => b.word.length - a.word.length);

  const canPlace = (w: string, r: number, c: number, across: boolean): number => {
    const dr = across ? 0 : 1;
    const dc = across ? 1 : 0;
    if (r < 0 || c < 0 || r + dr * (w.length - 1) >= S || c + dc * (w.length - 1) >= S) return -1;
    if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1;
    let crosses = 0;
    for (let i = 0; i < w.length; i += 1) {
      const rr = r + dr * i;
      const cc = c + dc * i;
      const ch = g[rr][cc];
      if (ch) {
        if (ch !== w[i]) return -1;
        crosses += 1;
      } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1;
    }
    return crosses;
  };
  const put = (e: CrosswordEntry, r: number, c: number, across: boolean) => {
    for (let i = 0; i < e.word.length; i += 1)
      g[r + (across ? 0 : i)][c + (across ? i : 0)] = e.word[i];
    placed.push({ ...e, r, c, across });
  };

  const box = () => {
    let r0 = S,
      c0 = S,
      r1 = 0,
      c1 = 0;
    for (const p of placed) {
      r0 = Math.min(r0, p.r);
      c0 = Math.min(c0, p.c);
      r1 = Math.max(r1, p.r + (p.across ? 0 : p.word.length - 1));
      c1 = Math.max(c1, p.c + (p.across ? p.word.length - 1 : 0));
    }
    return { r0, c0, r1, c1 };
  };
  const tryPlace = (e: CrosswordEntry): boolean => {
    const b = box();
    let best: { r: number; c: number; across: boolean; score: number } | null = null;
    for (const p of placed) {
      for (let i = 0; i < p.word.length; i += 1) {
        for (let j = 0; j < e.word.length; j += 1) {
          if (p.word[i] !== e.word[j]) continue;
          const across = !p.across;
          const pr = p.r + (p.across ? 0 : i);
          const pc = p.c + (p.across ? i : 0);
          const r = across ? pr : pr - j;
          const c = across ? pc - j : pc;
          const crosses = canPlace(e.word, r, c, across);
          if (crosses <= 0) continue;
          // Prefer more crossings, then a squarer, smaller grid.
          const r1 = Math.max(b.r1, r + (across ? 0 : e.word.length - 1));
          const c1 = Math.max(b.c1, c + (across ? e.word.length - 1 : 0));
          const h = r1 - Math.min(b.r0, r) + 1;
          const w = c1 - Math.min(b.c0, c) + 1;
          const score = crosses * 1000 - h * w - Math.abs(h - w) * 4;
          if (!best || score > best.score) best = { r, c, across, score };
        }
      }
    }
    if (best) put(e, best.r, best.c, best.across);
    return !!best;
  };

  let pending = order;
  if (pending.length) {
    put(pending[0], Math.floor(S / 2), Math.floor((S - pending[0].word.length) / 2), true);
    pending = pending.slice(1);
  }
  // Words that cannot join yet get another try once more words are on the grid.
  for (let pass = 0; pass < 3 && pending.length; pass += 1) {
    const left = pending.filter((e) => !tryPlace(e));
    if (left.length === pending.length) break;
    pending = left;
  }
  skipped.push(...pending.map((e) => e.word));
  return { placed, skipped };
}

export function buildCrossword(input: CrosswordInput): ToolDoc {
  const entries = parseCrossword(input.entries);
  const { placed, skipped } = layoutCrossword(entries);
  const title = input.title.trim() || 'Crossword';
  if (!placed.length)
    return {
      filename: safeFilename(title, 'crossword'),
      blocks: [
        { t: 'title', text: title },
        {
          t: 'note',
          text: 'Add at least two words, one per line, like "solid - Has a fixed shape".',
        },
      ],
    };
  const minR = Math.min(...placed.map((p) => p.r));
  const minC = Math.min(...placed.map((p) => p.c));
  const maxR = Math.max(...placed.map((p) => p.r + (p.across ? 0 : p.word.length - 1)));
  const maxC = Math.max(...placed.map((p) => p.c + (p.across ? p.word.length - 1 : 0)));
  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const letters: string[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ''),
  );
  for (const p of placed)
    for (let i = 0; i < p.word.length; i += 1)
      letters[p.r - minR + (p.across ? 0 : i)][p.c - minC + (p.across ? i : 0)] = p.word[i];

  // Number the starts in reading order.
  const starts = [...new Set(placed.map((p) => `${p.r - minR},${p.c - minC}`))].map(
    (k) => k.split(',').map(Number) as [number, number],
  );
  starts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const numAt = new Map(starts.map(([r, c], i) => [`${r},${c}`, i + 1]));
  const corner = letters.map((row, r) =>
    row.map((_, c) => (numAt.has(`${r},${c}`) ? String(numAt.get(`${r},${c}`)) : '')),
  );
  const dark = letters.map((row) => row.map((ch) => !ch));
  const clue = (p: Placed) =>
    `${numAt.get(`${p.r - minR},${p.c - minC}`)}. ${p.clue || '(no clue given)'} (${p.word.length})`;
  const sortByNum = (a: Placed, b: Placed) =>
    (numAt.get(`${a.r - minR},${a.c - minC}`) ?? 0) -
    (numAt.get(`${b.r - minR},${b.c - minC}`) ?? 0);
  const cell = Math.min(10, 178 / cols);
  const blocks: ToolBlock[] = [
    { t: 'title', text: title },
    {
      t: 'fields',
      items: [
        ['Name', ''],
        ['Date', ''],
      ],
    },
    {
      t: 'grid',
      cells: letters.map((r) => r.map(() => '')),
      dark,
      corner,
      cellMm: cell,
      fontPt: 11,
    },
    { t: 'h', text: 'Across' },
    { t: 'ol', items: [] },
    { t: 'h', text: 'Down' },
  ];
  // Replace the placeholder list with numbered clue paragraphs (numbers are not sequential per list).
  blocks.splice(
    4,
    1,
    ...placed
      .filter((p) => p.across)
      .sort(sortByNum)
      .map((p) => ({ t: 'p', text: clue(p) }) as ToolBlock),
  );
  blocks.push(
    ...placed
      .filter((p) => !p.across)
      .sort(sortByNum)
      .map((p) => ({ t: 'p', text: clue(p) }) as ToolBlock),
  );
  if (skipped.length)
    blocks.push({
      t: 'note',
      text: `Could not be linked into the grid (add words that share letters): ${skipped.join(', ')}`,
    });
  if (input.includeAnswerKey)
    blocks.push(
      { t: 'break' },
      { t: 'title', text: `${title}: Answer Key` },
      { t: 'grid', cells: letters, dark, corner, cellMm: cell, fontPt: 11 },
    );
  return { filename: safeFilename(title, 'crossword'), blocks };
}
