import { readZipText, xmlText, ZipError } from './zip';

/** Spreadsheets: the first sheet of an .xlsx as rows of cell text. */

/** "AB12" → 27 (zero-based column). */
function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** The text runs (<t>) inside a piece of XML, joined. */
function runs(xml: string): string {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
    .map((m) => xmlText(m[1] ?? ''))
    .join('');
}

export function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => runs(m[1] ?? ''));
}

/** Rows of cell text from a worksheet's XML; empty trailing rows dropped. */
export function sheetRows(sheetXml: string, strings: readonly string[]): string[][] {
  const rows: string[][] = [];
  for (const row of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const cell of (row[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cell[1] ?? '';
      const body = cell[2] ?? '';
      const ref = /\br="([A-Z]+)\d*"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const value = xmlText(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '');
      let text = value;
      if (type === 's') text = strings[Number(value)] ?? '';
      else if (type === 'inlineStr') text = runs(body);
      else if (type === 'b') text = value === '1' ? 'TRUE' : 'FALSE';
      const at = ref ? columnIndex(ref) : cells.length;
      while (cells.length < at) cells.push('');
      cells[at] = text;
    }
    rows.push(cells);
  }
  while (rows.length > 0 && (rows.at(-1) ?? []).every((c) => c.trim() === '')) rows.pop();
  return rows;
}

export async function readXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const files = await readZipText(
    buffer,
    (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n),
  );
  const sheets = Object.keys(files)
    .filter((n) => n.startsWith('xl/worksheets/'))
    .sort((a, b) => Number(/\d+/.exec(a)?.[0]) - Number(/\d+/.exec(b)?.[0]));
  const first = sheets[0];
  if (!first) throw new ZipError('No sheet in this workbook.');
  return sheetRows(files[first] ?? '', sharedStrings(files['xl/sharedStrings.xml'] ?? ''));
}
