import {
  answerCell,
  answersString,
  type ResultRow,
  SET_CODES,
  type SetCode,
} from '@kiwiteach/shared';
import { csvLine, parseDelimited } from '../question-bank/tools/csv';
import { readXlsx } from '../question-bank/tools/xlsx';

/**
 * Sheets typed into a spreadsheet or exported by an OMR machine: a roll
 * number, the set (optional), and either one answers column ("ABCD-A") or
 * one column per question (Q1, Q2, ... or 1, 2, ...), as the old app's
 * upload took them.
 */

export interface ParsedResponses {
  rows: ResultRow[];
  /** Spreadsheet line (1-based, with the header) and why it was skipped. */
  problems: { line: number; reason: 'no_roll' | 'bad_set' | 'bad_answer' }[];
}

const ROLL = /^(roll|roll\s*(no\.?|number|#)|admission\s*(no\.?|number)|student\s*roll)$/i;
const SET = /^(set|set\s*code|booklet|booklet\s*(no\.?|code|set)|paper\s*set|version)$/i;
const ANSWERS = /^(answers?|responses?|marked|answer\s*string)$/i;
const QUESTION = /^q?\.?\s*(\d{1,3})$/i;

export class ResponsesFileError extends Error {
  override name = 'ResponsesFileError';
}

export function parseResponses(table: readonly string[][]): ParsedResponses {
  const header = (table[0] ?? []).map((h) => h.trim());
  const roll = header.findIndex((h) => ROLL.test(h));
  if (roll < 0) throw new ResponsesFileError('no_roll_column');
  const set = header.findIndex((h) => SET.test(h));
  const answers = header.findIndex((h) => ANSWERS.test(h));
  const questions = header
    .map((h, i) => ({ i, n: Number(QUESTION.exec(h)?.[1] ?? 0) }))
    .filter((q) => q.n > 0)
    .sort((a, b) => a.n - b.n);
  if (answers < 0 && questions.length === 0) throw new ResponsesFileError('no_answer_columns');

  const out: ParsedResponses = { rows: [], problems: [] };
  table.slice(1).forEach((cells, r) => {
    const line = r + 2;
    const rollNumber = (cells[roll] ?? '').trim().replace(/^'+/, '');
    if (!rollNumber) {
      out.problems.push({ line, reason: 'no_roll' });
      return;
    }
    const setRaw = set >= 0 ? (cells[set] ?? '').trim().toUpperCase() : '';
    const setCode = setRaw === '' ? null : setRaw;
    if (setCode !== null && !(SET_CODES as readonly string[]).includes(setCode)) {
      out.problems.push({ line, reason: 'bad_set' });
      return;
    }
    let marks: string | null = '';
    if (answers >= 0) marks = answersString(cells[answers] ?? '');
    else {
      const last = questions.at(-1)?.n ?? 0;
      const byNumber = new Map(questions.map((q) => [q.n, cells[q.i] ?? '']));
      for (let n = 1; n <= last && marks !== null; n += 1) {
        const mark = answerCell(byNumber.get(n) ?? '');
        marks = mark === null ? null : marks + mark;
      }
      marks = marks?.replace(/-+$/, '') ?? null;
    }
    if (marks === null || marks.length > 300) {
      out.problems.push({ line, reason: 'bad_answer' });
      return;
    }
    out.rows.push({
      rollNumber: rollNumber.slice(0, 40),
      setCode: setCode as SetCode | null,
      answers: marks,
    });
  });
  return out;
}

/** Rows of a .csv, .tsv or .xlsx file. */
export async function readResponsesFile(file: File): Promise<ParsedResponses> {
  const table = /\.xlsx$/i.test(file.name)
    ? await readXlsx(await file.arrayBuffer())
    : parseDelimited(await file.text());
  return parseResponses(table);
}

/** A template with a column per question, for teachers typing marks in by hand. */
export function templateCsv(questionCount: number, sets: boolean): string {
  const header = ['Roll No', ...(sets ? ['Set'] : [])];
  for (let n = 1; n <= questionCount; n += 1) header.push(`Q${n}`);
  return `${csvLine(header)}\n`;
}
