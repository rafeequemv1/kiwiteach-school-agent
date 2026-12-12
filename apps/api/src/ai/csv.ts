/**
 * Spreadsheet-like files attached in the chat: a CSV becomes a Markdown table
 * the model can read, and an old Word (.doc) file gives up its text runs when
 * document conversion cannot read it.
 */

const MAX_ROWS = 400;
const MAX_COLUMNS = 30;
const MAX_CELL = 200;

/** The delimiter used most on the first line outside quotes: comma, semicolon or tab. */
function delimiterOf(text: string): string {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const counts = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const);
  return counts.sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';
}

/** Rows of cells; quoted cells may hold delimiters, doubled quotes and line breaks. */
export function parseCsv(text: string, maxRows = MAX_ROWS + 1): string[][] {
  const d = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length && rows.length < maxRows; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === d) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if ((cell !== '' || row.length > 0) && rows.length < maxRows) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const tidyCell = (c: string) =>
  c.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim().slice(0, MAX_CELL);

/** A CSV file as a Markdown table (the first row as its header), with a line saying how much is shown. */
export function csvToMarkdown(text: string): string {
  const all = parseCsv(text.replace(/^﻿/, ''));
  if (all.length === 0) return '';
  const more = all.length > MAX_ROWS;
  const rows = all.slice(0, MAX_ROWS);
  const width = Math.min(MAX_COLUMNS, Math.max(...rows.map((r) => r.length)));
  const line = (r: string[]) =>
    `| ${Array.from({ length: width }, (_, i) => tidyCell(r[i] ?? '')).join(' | ')} |`;
  const [head = [], ...body] = rows;
  return [
    `Table from a CSV file: ${body.length} rows${more ? ' shown (the file has more)' : ''}, ${width} columns.`,
    '',
    line(head),
    `| ${Array.from({ length: width }, () => '---').join(' | ')} |`,
    ...body.map(line),
  ].join('\n');
}

/**
 * Text runs from an old binary Word file: UTF-16 runs first (how Word stores
 * most text), else single-byte runs. Rough, but enough to read a question
 * paper when conversion fails.
 */
export function docTextRuns(bytes: Uint8Array, min = 6): string {
  const wide: string[] = [];
  let run = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = (bytes[i] ?? 0) | ((bytes[i + 1] ?? 0) << 8);
    const printable =
      code === 9 || code === 10 || code === 13 || (code >= 32 && code < 0xd800 && code !== 0xfffd);
    if (printable && code < 0x3000) run += String.fromCharCode(code);
    else {
      if (run.trim().length >= min && /[A-Za-z]{3}/.test(run)) wide.push(run);
      run = '';
    }
  }
  if (run.trim().length >= min) wide.push(run);
  const text = wide.join('\n');
  if (text.replace(/\s/g, '').length > 20) return text.replace(/\r/g, '\n');
  const narrow = new TextDecoder('latin1').decode(bytes).match(/[\x20-\x7e\t\r\n]{8,}/g) ?? [];
  return narrow.filter((r) => /[A-Za-z]{3}/.test(r)).join('\n');
}
