import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';
import { seededRandom, shuffle } from './random';

/* --------------------------------------------------------------- Place value chart --------------------------------------------------------------- */

export type PlaceValueSystem = 'indian' | 'international';

export type PlaceValueInput = {
  system: PlaceValueSystem;
  wholeDigits: number;
  decimals: number;
  /** Numbers to place on the chart (one per row); blank rows are added for practice. */
  numbers: string;
  blankRows: number;
};

const INDIAN = [
  'Ones',
  'Tens',
  'Hundreds',
  'Thousands',
  'Ten Thousands',
  'Lakhs',
  'Ten Lakhs',
  'Crores',
  'Ten Crores',
];
const INTERNATIONAL = [
  'Ones',
  'Tens',
  'Hundreds',
  'Thousands',
  'Ten Thousands',
  'Hundred Thousands',
  'Millions',
  'Ten Millions',
  'Hundred Millions',
];
const DECIMALS = ['Tenths', 'Hundredths', 'Thousandths'];

export function defaultPlaceValueInput(): PlaceValueInput {
  return {
    system: 'indian',
    wholeDigits: 7,
    decimals: 2,
    numbers: '12,34,567.89\n4,05,003.5',
    blankRows: 4,
  };
}

/** Split a number into its digits for each column (highest place first, then decimal places). */
export function placeDigits(raw: string, wholeDigits: number, decimals: number): string[] | null {
  const clean = String(raw || '').replace(/[,\s_]/g, '');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const [w, d = ''] = clean.split('.');
  if (w.replace(/^0+(?=\d)/, '').length > wholeDigits || d.length > decimals) return null;
  const whole = w
    .replace(/^0+(?=\d)/, '')
    .padStart(wholeDigits, ' ')
    .split('')
    .map((c) => (c === ' ' ? '' : c));
  const dec = d
    .padEnd(decimals, ' ')
    .split('')
    .map((c) => (c === ' ' ? '' : c));
  return [...whole, ...dec];
}

export function buildPlaceValueChart(input: PlaceValueInput): ToolDoc {
  const wholeDigits = Math.max(1, Math.min(9, Math.floor(input.wholeDigits)));
  const decimals = Math.max(0, Math.min(3, Math.floor(input.decimals)));
  const names = (input.system === 'indian' ? INDIAN : INTERNATIONAL)
    .slice(0, wholeDigits)
    .reverse();
  const head = [...names, ...DECIMALS.slice(0, decimals)];
  const rows: string[][] = [];
  const skipped: string[] = [];
  for (const n of input.numbers
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)) {
    const digits = placeDigits(n, wholeDigits, decimals);
    if (digits) rows.push(digits);
    else skipped.push(n);
  }
  for (let i = 0; i < Math.max(0, Math.min(20, input.blankRows)); i += 1)
    rows.push(head.map(() => ''));
  const cells = [head, ...rows];
  const shade = cells.map((r, ri) => r.map(() => ri === 0));
  const blocks: ToolBlock[] = [
    {
      t: 'title',
      text: `Place Value Chart (${input.system === 'indian' ? 'Indian system' : 'International system'})`,
    },
    {
      t: 'subtitle',
      text: decimals
        ? `Whole numbers and ${decimals} decimal place${decimals === 1 ? '' : 's'}`
        : 'Whole numbers',
    },
    {
      t: 'grid',
      cells,
      shade,
      cellMm: Math.min(19, 178 / head.length),
      fontPt: head.length > 8 ? 7 : 9,
    },
  ];
  if (decimals) blocks.push({ t: 'note', text: `The decimal point sits between Ones and Tenths.` });
  if (skipped.length)
    blocks.push({
      t: 'note',
      text: `Not placed (too many digits for this chart or not a number): ${skipped.join(', ')}`,
    });
  return {
    filename: safeFilename(`place-value-chart-${input.system}`, 'place-value-chart'),
    blocks,
  };
}

/* --------------------------------------------------------------- Ten frames --------------------------------------------------------------- */

export type TenFrameInput = { count: number; mode: 'blank' | 'filled'; seed: number };

export function defaultTenFrameInput(): TenFrameInput {
  return { count: 6, mode: 'blank', seed: 3 };
}

/** 'filled' draws a random number of dots (0-10) per frame and asks "How many?". */
export function buildTenFrames(input: TenFrameInput): ToolDoc {
  const n = Math.max(1, Math.min(24, Math.floor(input.count)));
  const rnd = seededRandom(input.seed);
  const blocks: ToolBlock[] = [
    { t: 'title', text: input.mode === 'filled' ? 'Ten Frames: How many?' : 'Blank Ten Frames' },
  ];
  if (input.mode === 'filled')
    blocks.push({
      t: 'fields',
      items: [
        ['Name', ''],
        ['Date', ''],
      ],
    });
  const answers: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const dots = input.mode === 'filled' ? Math.floor(rnd() * 11) : 0;
    answers.push(dots);
    const cells = [0, 1].map((r) =>
      Array.from({ length: 5 }, (_, c) => (r * 5 + c < dots ? '●' : '')),
    );
    blocks.push({
      t: 'grid',
      cells,
      cellMm: 18,
      fontPt: 20,
      caption: input.mode === 'filled' ? `${i + 1})  How many? ______` : undefined,
    });
  }
  if (input.mode === 'filled')
    blocks.push(
      { t: 'break' },
      { t: 'title', text: 'Answer Key' },
      { t: 'p', text: answers.map((a, i) => `${i + 1}) ${a}`).join('    ') },
    );
  return {
    filename: safeFilename(
      input.mode === 'filled' ? 'ten-frames-how-many' : 'blank-ten-frames',
      'ten-frames',
    ),
    blocks,
  };
}

/* --------------------------------------------------------------- Bingo cards --------------------------------------------------------------- */

export type BingoInput = {
  title: string;
  /** Words or numbers, one per line. */
  items: string;
  size: 3 | 4 | 5;
  cards: number;
  freeSpace: boolean;
  callerSheet: boolean;
  seed: number;
};

export function defaultBingoInput(): BingoInput {
  return {
    title: 'Science Vocabulary Bingo',
    items: [
      'atom',
      'cell',
      'energy',
      'force',
      'gravity',
      'mass',
      'matter',
      'molecule',
      'orbit',
      'photosynthesis',
      'planet',
      'pressure',
      'solid',
      'liquid',
      'gas',
      'friction',
      'magnet',
      'circuit',
      'volume',
      'density',
      'nucleus',
      'organ',
      'tissue',
      'climate',
      'erosion',
      'fossil',
      'habitat',
      'predator',
      'prey',
      'oxygen',
    ].join('\n'),
    size: 5,
    cards: 6,
    freeSpace: true,
    callerSheet: true,
    seed: 21,
  };
}

export function bingoItems(raw: string): string[] {
  const seen = new Set<string>();
  return String(raw || '')
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
}

export function bingoCards(input: BingoInput): {
  cards: string[][][];
  needed: number;
  available: number;
} {
  const items = bingoItems(input.items);
  const size = input.size;
  const center = size % 2 === 1 && input.freeSpace ? Math.floor(size / 2) : -1;
  const needed = size * size - (center >= 0 ? 1 : 0);
  const rnd = seededRandom(input.seed);
  const cards: string[][][] = [];
  const count = Math.max(1, Math.min(60, Math.floor(input.cards)));
  for (let k = 0; k < count; k += 1) {
    const picks = shuffle(items, rnd).slice(0, needed);
    const card: string[][] = [];
    let idx = 0;
    for (let r = 0; r < size; r += 1) {
      card.push(
        Array.from({ length: size }, (_, c) =>
          r === center && c === center ? 'FREE' : (picks[idx++] ?? ''),
        ),
      );
    }
    cards.push(card);
  }
  return { cards, needed, available: items.length };
}

export function buildBingo(input: BingoInput): ToolDoc {
  const { cards, needed, available } = bingoCards(input);
  const size = input.size;
  const center = size % 2 === 1 && input.freeSpace ? Math.floor(size / 2) : -1;
  const blocks: ToolBlock[] = [];
  cards.forEach((card, i) => {
    if (i > 0 && i % 2 === 0) blocks.push({ t: 'break' });
    blocks.push({
      t: 'grid',
      caption: `${input.title.trim() || 'Bingo'}  -  Card ${i + 1}`,
      cells: card,
      shade: card.map((r, ri) => r.map((_, ci) => ri === center && ci === center)),
      cellMm: size === 5 ? 22 : size === 4 ? 26 : 30,
      fontPt: 11,
    });
  });
  if (available < needed)
    blocks.unshift({
      t: 'note',
      text: `Add at least ${needed - available} more word${needed - available === 1 ? '' : 's'}: each card needs ${needed} different items and some squares are empty.`,
    });
  if (input.callerSheet) {
    blocks.push(
      { t: 'break' },
      { t: 'title', text: 'Caller Sheet' },
      {
        t: 'p',
        text: 'Read the words in any order and tick them off as you call them.',
        italic: true,
      },
    );
    blocks.push({ t: 'ol', items: bingoItems(input.items) });
  }
  return { filename: safeFilename(input.title, 'bingo-cards'), blocks };
}
