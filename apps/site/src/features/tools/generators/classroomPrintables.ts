import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';
import { seededRandom, shuffle } from './random';
import { lines } from './textLines';

/* --------------------------------------------------------------- Name tags & desk cards --------------------------------------------------------------- */

export type NameTagInput = { names: string; subtitle: string; style: 'tags' | 'desk' };

export function defaultNameTagInput(): NameTagInput {
  return {
    names: 'Aarav\nAnanya\nDiya\nIshaan\nKabir\nMeera\nRohan\nSara\nVihaan\nZara',
    subtitle: 'Class 4B',
    style: 'tags',
  };
}

export function buildNameTags(input: NameTagInput): ToolDoc {
  const names = lines(input.names);
  const sub = input.subtitle.trim();
  const desk = input.style === 'desk';
  const perPage = desk ? 4 : 10;
  const cols = desk ? 1 : 2;
  const blocks: ToolBlock[] = [];
  for (let p = 0; p * perPage < Math.max(1, names.length); p += 1) {
    if (p > 0) blocks.push({ t: 'break' });
    const chunk = names.slice(p * perPage, (p + 1) * perPage);
    const cells: string[][] = [];
    for (let i = 0; i < chunk.length; i += cols)
      cells.push(
        Array.from({ length: cols }, (_, k) =>
          chunk[i + k] ? (sub ? `${chunk[i + k]}\n${sub}` : chunk[i + k]) : '',
        ),
      );
    if (cells.length)
      blocks.push({
        t: 'grid',
        cells,
        cellMm: desk ? 178 : 89,
        cellHmm: desk ? 60 : 50,
        fontPt: desk ? 40 : 24,
      });
  }
  if (!names.length) blocks.push({ t: 'note', text: 'Type one name per line.' });
  return { filename: safeFilename(desk ? 'desk-name-cards' : 'name-tags', 'name-tags'), blocks };
}

/* --------------------------------------------------------------- Seating chart --------------------------------------------------------------- */

export type SeatingInput = {
  title: string;
  names: string;
  rows: number;
  columns: number;
  order: 'list' | 'alpha' | 'random';
  seed: number;
};

export function defaultSeatingInput(): SeatingInput {
  return {
    title: 'Class 6A Seating Plan',
    names:
      'Aarav Sharma\nAnanya Iyer\nDiya Patel\nIshaan Gupta\nKabir Singh\nMeera Nair\nRohan Das\nSara Khan\nVihaan Reddy\nZara Ali\nArjun Menon\nKavya Rao\nNikhil Jain\nPriya Bose\nTanvi Joshi',
    rows: 4,
    columns: 4,
    order: 'list',
    seed: 1,
  };
}

export function seatingGrid(input: SeatingInput): { cells: string[][]; unseated: string[] } {
  const rows = Math.max(1, Math.min(12, Math.floor(input.rows)));
  const cols = Math.max(1, Math.min(10, Math.floor(input.columns)));
  let names = lines(input.names);
  if (input.order === 'alpha') names = [...names].sort((a, b) => a.localeCompare(b));
  if (input.order === 'random') names = shuffle(names, seededRandom(input.seed));
  const cells = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => names[r * cols + c] ?? ''),
  );
  return { cells, unseated: names.slice(rows * cols) };
}

export function buildSeatingChart(input: SeatingInput): ToolDoc {
  const { cells, unseated } = seatingGrid(input);
  const cols = cells[0].length;
  const w = 178 / cols;
  const title = input.title.trim() || 'Seating Plan';
  const list: string[][] = [];
  cells.forEach((row, r) => {
    row.forEach((n, c) => {
      if (n) list.push([n, String(r + 1), String(c + 1)]);
    });
  });
  list.sort((a, b) => a[0].localeCompare(b[0]));
  const blocks: ToolBlock[] = [
    { t: 'title', text: title },
    { t: 'subtitle', text: "FRONT: board and teacher's desk" },
    { t: 'grid', cells, cellMm: w, cellHmm: Math.min(28, w * 0.6), fontPt: cols > 6 ? 9 : 11 },
  ];
  if (unseated.length)
    blocks.push({ t: 'note', text: `No desk for: ${unseated.join(', ')}. Add rows or columns.` });
  blocks.push(
    { t: 'h', text: 'Find a student' },
    { t: 'table', head: ['Student', 'Row (from front)', 'Seat (from left)'], rows: list },
  );
  return { filename: safeFilename(title, 'seating-chart'), blocks };
}

/* --------------------------------------------------------------- Flashcards --------------------------------------------------------------- */

export type FlashcardInput = { title: string; cards: string; doubleSided: boolean };

export function defaultFlashcardInput(): FlashcardInput {
  return {
    title: 'Science Vocabulary',
    cards: [
      'Photosynthesis - How green plants make food using sunlight',
      'Evaporation - Liquid changing into gas',
      'Habitat - The natural home of a plant or animal',
      'Force - A push or a pull',
      'Mammal - Animal that feeds its young on milk',
      'Conductor - Material that lets heat or electricity pass through',
      'Germination - A seed starting to grow',
      'Predator - Animal that hunts other animals for food',
    ].join('\n'),
    doubleSided: true,
  };
}

export function parseFlashcards(raw: string): Array<[string, string]> {
  return lines(raw).map((ln) => {
    const m = ln.match(/^(.+?)\s*(?:\s-\s|\t|\||:)\s*(.+)$/);
    return m ? [m[1].trim(), m[2].trim()] : [ln, ''];
  });
}

/** 8 cards per page (2 x 4). Back pages mirror each row so they line up when printed double-sided (flip on long edge). */
export function buildFlashcards(input: FlashcardInput): ToolDoc {
  const cards = parseFlashcards(input.cards);
  const title = input.title.trim() || 'Flashcards';
  const blocks: ToolBlock[] = [];
  const W = 89;
  const H = 60;
  for (let p = 0; p * 8 < cards.length; p += 1) {
    const chunk = cards.slice(p * 8, p * 8 + 8);
    const rows = (pick: (c: [string, string]) => string, mirror: boolean) => {
      const out: string[][] = [];
      for (let i = 0; i < chunk.length; i += 2) {
        const row = [chunk[i] ? pick(chunk[i]) : '', chunk[i + 1] ? pick(chunk[i + 1]) : ''];
        out.push(mirror ? row.reverse() : row);
      }
      return out;
    };
    if (p > 0) blocks.push({ t: 'break' });
    blocks.push({
      t: 'grid',
      caption: `${title}: fronts (page ${p + 1})`,
      cells: rows((c) => c[0], false),
      cellMm: W,
      cellHmm: H,
      fontPt: 20,
    });
    blocks.push({ t: 'break' });
    blocks.push({
      t: 'grid',
      caption: input.doubleSided
        ? `${title}: backs (print on the reverse, flip on long edge)`
        : `${title}: answers`,
      cells: rows((c) => c[1], input.doubleSided),
      cellMm: W,
      cellHmm: H,
      fontPt: 13,
    });
  }
  if (!cards.length)
    blocks.push({ t: 'note', text: 'Type one card per line, like "Force - A push or a pull".' });
  return { filename: safeFilename(title, 'flashcards'), blocks };
}
