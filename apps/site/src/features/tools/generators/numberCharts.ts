import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';
import { seededRandom } from './random';

/* --------------------------------------------------------------- Number chart (hundred chart) --------------------------------------------------------------- */

export type NumberChartInput = {
  title: string;
  start: number;
  end: number;
  columns: number;
  /** Which numbers to leave blank for practice. */
  blanks: 'none' | 'evens' | 'odds' | 'random' | 'all';
  /** Share of cells left blank in 'random' mode (0-1). */
  blankShare: number;
  includeAnswerKey: boolean;
  seed: number;
};

export function defaultNumberChartInput(): NumberChartInput {
  return {
    title: 'Hundred Chart (1-100)',
    start: 1,
    end: 100,
    columns: 10,
    blanks: 'none',
    blankShare: 0.3,
    includeAnswerKey: true,
    seed: 11,
  };
}

export function numberChartCells(input: NumberChartInput, showAll = false): string[][] {
  const lo = Math.min(input.start, input.end);
  const hi = Math.min(Math.max(input.start, input.end), lo + 399);
  const cols = Math.max(2, Math.min(15, Math.floor(input.columns)));
  const rnd = seededRandom(input.seed);
  const cells: string[][] = [];
  let row: string[] = [];
  for (let n = lo; n <= hi; n += 1) {
    const hide =
      !showAll &&
      (input.blanks === 'all' ||
        (input.blanks === 'evens' && n % 2 === 0) ||
        (input.blanks === 'odds' && n % 2 !== 0) ||
        (input.blanks === 'random' && rnd() < Math.max(0, Math.min(1, input.blankShare))));
    row.push(hide ? '' : String(n));
    if (row.length === cols) {
      cells.push(row);
      row = [];
    }
  }
  if (row.length) cells.push([...row, ...Array.from({ length: cols - row.length }, () => '')]);
  return cells;
}

export function buildNumberChart(input: NumberChartInput): ToolDoc {
  const cols = Math.max(2, Math.min(15, Math.floor(input.columns)));
  const cell = Math.min(17, 178 / cols);
  const practice = input.blanks !== 'none';
  const blocks: ToolBlock[] = [
    { t: 'title', text: input.title.trim() || 'Number Chart' },
    ...(practice
      ? ([
          {
            t: 'fields',
            items: [
              ['Name', ''],
              ['Date', ''],
            ],
          },
        ] as ToolBlock[])
      : []),
    ...(practice
      ? ([{ t: 'p', text: 'Fill in the missing numbers.', italic: true }] as ToolBlock[])
      : []),
    { t: 'grid', cells: numberChartCells(input), cellMm: cell, fontPt: cols > 10 ? 10 : 13 },
  ];
  if (practice && input.includeAnswerKey) {
    blocks.push(
      { t: 'break' },
      { t: 'title', text: 'Answer Key' },
      {
        t: 'grid',
        cells: numberChartCells(input, true),
        cellMm: cell,
        fontPt: cols > 10 ? 10 : 13,
      },
    );
  }
  return { filename: safeFilename(input.title, 'number-chart'), blocks };
}

/* --------------------------------------------------------------- Multiplication tables --------------------------------------------------------------- */

export type TimesTablesInput = {
  from: number;
  to: number;
  upTo: number;
  mode: 'tables' | 'grid' | 'practice';
  practiceCount: number;
  includeAnswerKey: boolean;
  seed: number;
};

export function defaultTimesTablesInput(): TimesTablesInput {
  return {
    from: 2,
    to: 20,
    upTo: 10,
    mode: 'tables',
    practiceCount: 40,
    includeAnswerKey: true,
    seed: 5,
  };
}

export function buildTimesTables(input: TimesTablesInput): ToolDoc {
  const from = Math.max(1, Math.min(input.from, input.to));
  const to = Math.min(50, Math.max(input.from, input.to));
  const upTo = Math.max(1, Math.min(20, Math.floor(input.upTo)));
  const title = `Multiplication Tables ${from} to ${to}`;
  const blocks: ToolBlock[] = [];
  if (input.mode === 'tables') {
    blocks.push({ t: 'title', text: title }, { t: 'subtitle', text: `Each table up to x ${upTo}` });
    const perRow = 4;
    const tables = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    for (let i = 0; i < tables.length; i += perRow) {
      const group = tables.slice(i, i + perRow);
      blocks.push({
        t: 'table',
        head: group.map((n) => `Table of ${n}`),
        rows: Array.from({ length: upTo }, (_, k) =>
          group.map((n) => `${n} x ${k + 1} = ${n * (k + 1)}`),
        ),
      });
    }
  } else if (input.mode === 'grid') {
    const size = Math.min(20, Math.max(upTo, to - from + 1, 2));
    const head = ['x', ...Array.from({ length: size }, (_, i) => String(i + 1))];
    const cells = [
      head,
      ...Array.from({ length: size }, (_, r) => [
        String(r + 1),
        ...Array.from({ length: size }, (_, c) => String((r + 1) * (c + 1))),
      ]),
    ];
    const shade = cells.map((row, r) => row.map((_, c) => r === 0 || c === 0));
    blocks.push(
      { t: 'title', text: `Multiplication Chart 1 to ${size}` },
      {
        t: 'grid',
        cells,
        shade,
        cellMm: Math.min(14, 178 / (size + 1)),
        fontPt: size > 12 ? 8 : 11,
      },
    );
  } else {
    const rnd = seededRandom(input.seed);
    const n = Math.max(1, Math.min(100, Math.floor(input.practiceCount)));
    const qs = Array.from({ length: n }, () => {
      const a = from + Math.floor(rnd() * (to - from + 1));
      const b = 1 + Math.floor(rnd() * upTo);
      return [a, b] as const;
    });
    const cols = 4;
    const grid = (withAns: boolean) => {
      const rows: string[][] = [];
      for (let i = 0; i < qs.length; i += cols)
        rows.push(
          Array.from({ length: cols }, (_, k) =>
            qs[i + k]
              ? `${i + k + 1})  ${qs[i + k][0]} x ${qs[i + k][1]} = ${withAns ? qs[i + k][0] * qs[i + k][1] : '_____'}`
              : '',
          ),
        );
      return rows;
    };
    blocks.push(
      { t: 'title', text: `Times Tables Practice (${from}-${to})` },
      {
        t: 'fields',
        items: [
          ['Name', ''],
          ['Date', ''],
          ['Score', `____ / ${n}`],
        ],
      },
      { t: 'table', head: [], rows: grid(false) },
    );
    if (input.includeAnswerKey)
      blocks.push(
        { t: 'break' },
        { t: 'title', text: 'Answer Key' },
        { t: 'table', head: [], rows: grid(true) },
      );
  }
  return {
    filename: safeFilename(
      input.mode === 'grid' ? 'multiplication-chart' : title,
      'multiplication-tables',
    ),
    blocks,
  };
}
