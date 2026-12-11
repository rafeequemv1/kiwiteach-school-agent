import { draftsFromTable } from './check';
import { parseDelimited } from './csv';
import { htmlText, readDocx } from './docx';
import type { Draft } from './draft';
import { parseQuestionText } from './parse-text';
import { readXlsx } from './xlsx';

export type ImportFormat = 'csv' | 'xlsx' | 'docx' | 'text';

/** File types the import accepts, for the file picker. */
export const IMPORT_ACCEPT = '.csv,.tsv,.xlsx,.docx,.txt,.md,.mmd,.html,.htm';

/** Questions from an import file, by its extension. */
export async function readImportFile(
  file: File,
): Promise<{ format: ImportFormat; drafts: Draft[] }> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) {
    return { format: 'xlsx', drafts: draftsFromTable(await readXlsx(await file.arrayBuffer())) };
  }
  if (name.endsWith('.csv') || name.endsWith('.tsv')) {
    return { format: 'csv', drafts: draftsFromTable(parseDelimited(await file.text())) };
  }
  if (name.endsWith('.docx')) {
    return { format: 'docx', drafts: parseQuestionText(await readDocx(await file.arrayBuffer())) };
  }
  const text = await file.text();
  // Mathpix exports: HTML, or Markdown (.md / .mmd) whose maths is already $…$.
  const plain = /\.html?$/.test(name) ? htmlText(text) : text;
  return { format: 'text', drafts: parseQuestionText(plain) };
}

/** Questions from pasted text: spreadsheet cells if it has a header row, else paper text. */
export function readPastedText(text: string): { format: ImportFormat; drafts: Draft[] } {
  const table = draftsFromTable(parseDelimited(text));
  if (table.length > 0 && text.includes('\t')) return { format: 'csv', drafts: table };
  return { format: 'text', drafts: parseQuestionText(text) };
}
