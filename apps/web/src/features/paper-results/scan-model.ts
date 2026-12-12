import { BLANK, type ResultRow, type SetCode } from '@kiwiteach/shared';
import { PER_SHEET } from './omr-geometry';
import type { SheetRead } from './omr-read';

/**
 * What the review screen edits: one student's answers, from one scanned
 * sheet or, for tests longer than one sheet, from their sheets put together
 * by roll number and set.
 */

export interface ReviewSheet {
  id: string;
  names: string[];
  previews: string[];
  rollNumber: string;
  setCode: SetCode | null;
  /** One character per question of the test. */
  answers: string;
  /** 0-based questions worth a look. */
  flagged: number[];
  rollFlagged: boolean;
  setFlagged: boolean;
}

export interface ScannedPage {
  name: string;
  preview: string;
  read: SheetRead;
}

function place(answers: string, at: number, part: string): string {
  return answers.slice(0, at) + part + answers.slice(at + part.length);
}

export function toReviewSheets(
  pages: readonly ScannedPage[],
  questionCount: number,
): ReviewSheet[] {
  const blank = BLANK.repeat(questionCount);
  const multiSheet = questionCount > PER_SHEET;
  const out: ReviewSheet[] = [];
  const byStudent = new Map<string, ReviewSheet>();
  pages.forEach(({ name, preview, read }, i) => {
    const key = `${read.roll}|${read.setCode ?? ''}`;
    const joined = multiSheet && !read.rollFlagged ? byStudent.get(key) : undefined;
    const sheet: ReviewSheet = joined ?? {
      id: `scan-${i}`,
      names: [],
      previews: [],
      rollNumber: read.roll.replace(/\?/g, ''),
      setCode: read.setCode,
      answers: blank,
      flagged: [],
      rollFlagged: read.rollFlagged,
      setFlagged: read.setFlagged,
    };
    sheet.names.push(name);
    sheet.previews.push(preview);
    sheet.answers = place(sheet.answers, read.page * PER_SHEET, read.answers).slice(
      0,
      questionCount,
    );
    sheet.flagged = [...sheet.flagged, ...read.flagged].sort((a, b) => a - b);
    if (!joined) {
      out.push(sheet);
      if (multiSheet) byStudent.set(key, sheet);
    }
  });
  return out;
}

/** Still needs the teacher: no roll number, an unclear roll or set, or marked questions. */
export function needsLook(s: ReviewSheet): boolean {
  return s.rollNumber === '' || s.rollFlagged || s.setFlagged || s.flagged.length > 0;
}

export function toResultRows(sheets: readonly ReviewSheet[]): ResultRow[] {
  return sheets
    .filter((s) => s.rollNumber.trim() !== '')
    .map((s) => ({
      rollNumber: s.rollNumber.trim(),
      setCode: s.setCode,
      answers: s.answers.replace(/-+$/, ''),
    }));
}

/** Sends rows in parts that stay well under the API's 64 KB request limit. */
export function inParts<T extends { answers: string }>(rows: readonly T[]): T[][] {
  const parts: T[][] = [];
  let part: T[] = [];
  let size = 0;
  for (const row of rows) {
    const bytes = row.answers.length + 80;
    if (part.length > 0 && (size + bytes > 40_000 || part.length >= 400)) {
      parts.push(part);
      part = [];
      size = 0;
    }
    part.push(row);
    size += bytes;
  }
  if (part.length) parts.push(part);
  return parts;
}
