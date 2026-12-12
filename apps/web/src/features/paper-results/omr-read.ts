import { BLANK, MULTI, SET_CODES, type SetCode } from '@kiwiteach/shared';
import {
  BUBBLE,
  MARK_SIZE,
  MARKS,
  type OmrPage,
  ORIENT,
  omrPages,
  PAPER_SPOTS,
  PER_SHEET,
  type Pt,
} from './omr-geometry';
import { findMarks, type Gray, homography, sampleDisc } from './omr-image';

/**
 * Reads one filled OMR sheet from a grey image (decision 0020), the old
 * app's approach without OpenCV: find the four corner squares, map the
 * frame onto the photo, and measure how dark each bubble's centre is
 * against the corner squares (black) and blank paper (white).
 */

export interface SheetRead {
  /** 0-based sheet of the test (tests longer than one sheet). */
  page: number;
  roll: string;
  rollFlagged: boolean;
  setCode: SetCode | null;
  setFlagged: boolean;
  /** One character per question on this sheet: A-D, '-' blank, '*' several marks. */
  answers: string;
  /** 0-based question numbers (over the whole test) worth a look: faint or double marks. */
  flagged: number[];
  /** How dark each bubble read, 0 paper to 1 ink, by question on this sheet. */
  levels: number[][];
}

export type ReadFailure = 'marks_not_found' | 'low_contrast';

const SPAN_X = MARKS[1].x - MARKS[0].x;
const SAMPLE = BUBBLE * 0.3;

interface Pick {
  /** Index of the one filled bubble, -1 none, -2 several. */
  index: number;
  flagged: boolean;
}

/** Thresholds from the sheet itself: empty bubbles are most of them, filled ones stand out. */
export function thresholds(levels: readonly number[][]): { filled: number; faint: number } {
  const all = levels.flat().sort((a, b) => a - b);
  const empty = all[Math.floor(all.length / 2)] ?? 0;
  const strong = levels
    .map((row) => Math.max(...row))
    .filter((m) => m > empty + 0.25)
    .sort((a, b) => a - b);
  const typical = strong[Math.floor(strong.length / 2)] ?? 0.9;
  const filled = Math.min(0.55, Math.max(0.3, (empty + typical) / 2));
  return { filled, faint: Math.max(empty + 0.12, filled * 0.45) };
}

export function pick(levels: readonly number[], t: { filled: number; faint: number }): Pick {
  const on = levels.flatMap((v, i) => (v >= t.filled ? [i] : []));
  if (on.length > 1) return { index: -2, flagged: true };
  const faint = levels.filter((v) => v >= t.faint && v < t.filled).length;
  if (on.length === 0) return { index: -1, flagged: faint > 0 };
  return { index: on[0] as number, flagged: faint > 0 };
}

/** The frame-to-image map, turned round when the sheet was scanned upside down. */
function frameMap(g: Gray, found: Pt[]): number[] {
  const straight = homography(MARKS, found);
  const [tl, tr, bl, br] = found as [Pt, Pt, Pt, Pt];
  const turned = homography(MARKS, [br, bl, tr, tl]);
  const dot = (h: number[]) => sampleDisc(g, h, ORIENT, ORIENT.size * 0.3);
  return dot(turned) < dot(straight) ? turned : straight;
}

/** The frame-to-image map of a sheet, or null when its corner squares are not found (admin OMR lab). */
export function sheetMap(g: Gray): number[] | null {
  const found = findMarks(g, MARK_SIZE / SPAN_X, (MARKS[2].y - MARKS[0].y) / SPAN_X);
  return found ? frameMap(g, found) : null;
}

export function readSheet(g: Gray, questionCount: number): SheetRead | ReadFailure {
  const found = findMarks(g, MARK_SIZE / SPAN_X, (MARKS[2].y - MARKS[0].y) / SPAN_X);
  if (!found) return 'marks_not_found';
  const h = frameMap(g, found);
  const black = MARKS.reduce((s, m) => s + sampleDisc(g, h, m, MARK_SIZE * 0.3), 0) / 4;
  const paper = PAPER_SPOTS.map((p) => sampleDisc(g, h, p, 1.2)).sort((a, b) => a - b);
  const white = paper[Math.floor(paper.length / 2)] ?? 255;
  if (white - black < 40) return 'low_contrast';
  const level = (p: Pt) =>
    Math.min(1, Math.max(0, (white - sampleDisc(g, h, p, SAMPLE)) / (white - black)));
  const levelsOf = (spots: readonly Pt[]) => spots.map(level);

  const pages = omrPages(questionCount);
  const first = pages[0] as OmrPage;
  let page = first;
  const sheetLevels = levelsOf(first.sheet);
  const rollLevels = first.roll.map(levelsOf);
  const setLevels = levelsOf(first.set);
  // Printed marks (the sheet number, a pre-filled set) are as dark as the corners.
  const printed = { filled: 0.5, faint: 0.3 };
  if (pages.length > 1) {
    const which = pick(sheetLevels, printed);
    if (which.index >= 0) page = pages[which.index] ?? first;
  }
  const levels = page.questions.map((q) => levelsOf(q.bubbles));
  const t = thresholds([...levels, ...rollLevels, setLevels]);

  let roll = '';
  let rollFlagged = false;
  for (const column of rollLevels) {
    const p = pick(column, t);
    if (p.index >= 0) roll += String(p.index);
    if (p.index === -2) roll += '?';
    rollFlagged ||= p.flagged;
  }
  const set = pick(setLevels, t);
  let answers = '';
  const flagged: number[] = [];
  levels.forEach((row, i) => {
    const p = pick(row, t);
    answers += p.index >= 0 ? SET_CODES[p.index] : p.index === -2 ? MULTI : BLANK;
    if (p.flagged) flagged.push(page.index * PER_SHEET + i);
  });
  return {
    page: page.index,
    roll,
    rollFlagged: rollFlagged || roll === '' || roll.includes('?'),
    setCode: set.index >= 0 ? (SET_CODES[set.index] as SetCode) : null,
    setFlagged: set.flagged || set.index === -2,
    answers,
    flagged,
    levels,
  };
}
