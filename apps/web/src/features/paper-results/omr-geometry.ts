/**
 * Where everything sits on a printed OMR sheet, in millimetres from the
 * sheet frame's top-left corner. The print draws from these numbers and the
 * scan reader samples them, so the two always agree (decision 0020).
 *
 * The frame is 184 x 252 mm, which fits A4 and Letter inside 10 mm margins.
 * Four solid 6 mm squares sit in its corners; a reader finds them, maps the
 * frame onto the photo and needs nothing else to align.
 */

export interface Pt {
  x: number;
  y: number;
}

export const FRAME = { w: 184, h: 252 } as const;
export const MARK_SIZE = 6;
/** Centres of the corner squares: top-left, top-right, bottom-left, bottom-right. */
export const MARKS: readonly [Pt, Pt, Pt, Pt] = [
  { x: 3, y: 3 },
  { x: FRAME.w - 3, y: 3 },
  { x: 3, y: FRAME.h - 3 },
  { x: FRAME.w - 3, y: FRAME.h - 3 },
];
/**
 * A small solid square beside the top-left mark only, so a sheet scanned
 * upside down can be turned round; the same spot turned round stays blank.
 */
export const ORIENT = { x: 12, y: 3, size: 3 } as const;
/** Spots kept blank, for reading the paper's own whiteness. */
export const PAPER_SPOTS: readonly Pt[] = [
  { x: 26, y: 3 },
  { x: 92, y: 3 },
  { x: 158, y: 3 },
  { x: 26, y: 249 },
  { x: 92, y: 249 },
  { x: 158, y: 249 },
];

export const BUBBLE = 3.6;
export const ROLL_DIGITS = 8;
export const ROWS = 34;
export const COLUMNS = 6;
export const PER_SHEET = ROWS * COLUMNS;

const ROLL_X = 99;
const ROLL_Y = 46;
const DIGIT_PITCH = 4.8;
const ROW_PITCH = 4.3;
const SET_X = 146;
const SHEET_X = 160;
const QUESTION_Y = 98;
const COLUMN_X = 5;
const COLUMN_W = 29.4;
const OPTION_PITCH = 4.8;

export const ROLL_BOX = { x: ROLL_X - 4, y: 30, w: ROLL_DIGITS * DIGIT_PITCH + 3.2, h: 64 };
export const SET_BOX = { x: SET_X - 5, y: 30, w: 10, h: 33 };
export const SHEET_BOX = { x: SHEET_X - 4, y: 30, w: 20, h: 16 };

export interface QuestionSpot {
  /** 1-based question number on the paper. */
  number: number;
  /** Where the number is written (right edge, centre line). */
  label: Pt;
  bubbles: Pt[];
}

export interface OmrPage {
  /** 0-based sheet of the test; a test longer than PER_SHEET questions takes more. */
  index: number;
  pages: number;
  /** Column by digit, then row by value 0 to 9. */
  roll: Pt[][];
  /** Write-in boxes above the roll columns. */
  rollBoxes: Pt[];
  /** A to D. */
  set: Pt[];
  /** One bubble per sheet of the test, printed filled on its own sheet. */
  sheet: Pt[];
  questions: QuestionSpot[];
}

export function rollBubble(digit: number, value: number): Pt {
  return { x: ROLL_X + digit * DIGIT_PITCH, y: ROLL_Y + value * ROW_PITCH };
}

/** The sheets for a test of `count` questions (at least one). */
export function omrPages(count: number): OmrPage[] {
  const pages = Math.max(1, Math.ceil(count / PER_SHEET));
  return Array.from({ length: pages }, (_, index) => {
    const first = index * PER_SHEET;
    const here = Math.max(0, Math.min(PER_SHEET, count - first));
    return {
      index,
      pages,
      roll: Array.from({ length: ROLL_DIGITS }, (_, d) =>
        Array.from({ length: 10 }, (_, v) => rollBubble(d, v)),
      ),
      rollBoxes: Array.from({ length: ROLL_DIGITS }, (_, d) => ({
        x: ROLL_X + d * DIGIT_PITCH,
        y: 39.5,
      })),
      set: Array.from({ length: 4 }, (_, i) => ({ x: SET_X, y: ROLL_Y - 8 + i * 6 })),
      sheet:
        pages > 1
          ? Array.from({ length: pages }, (_, i) => ({ x: SHEET_X + i * 6, y: ROLL_Y - 8 + 3 }))
          : [],
      questions: Array.from({ length: here }, (_, i) => {
        const column = Math.floor(i / ROWS);
        const row = i % ROWS;
        const left = COLUMN_X + column * COLUMN_W;
        const y = QUESTION_Y + row * ROW_PITCH;
        return {
          number: first + i + 1,
          label: { x: left + 7, y },
          bubbles: Array.from({ length: 4 }, (_, k) => ({ x: left + 10.2 + k * OPTION_PITCH, y })),
        };
      }),
    };
  });
}

/** The roll number as bubbles: one digit per column from the left; null when it is not all digits. */
export function rollDigits(roll: string | null | undefined): number[] | null {
  const v = (roll ?? '').trim();
  if (!/^\d+$/.test(v) || v.length > ROLL_DIGITS) return null;
  return [...v].map(Number);
}
