import { readZipText, xmlText, ZipError } from './zip';

/**
 * Word: the text of a .docx, one line per paragraph, for the question parser.
 * Equations (Office Math) come through as their plain text; pictures are
 * dropped (give a figure URL in a spreadsheet import instead).
 */
export function documentText(xml: string): string {
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? xml;
  const lines: string[] = [];
  for (const p of body.matchAll(/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g)) {
    let line = '';
    for (const piece of (p[1] ?? '').matchAll(
      /<(w|m):t(?:\s[^>]*)?>([\s\S]*?)<\/\1:t>|<w:(tab|br|cr)\b[^>]*\/>/g,
    )) {
      if (piece[3] === 'tab') line += '\t';
      else if (piece[3]) line += '\n';
      else line += xmlText(piece[2] ?? '');
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export async function readDocx(buffer: ArrayBuffer): Promise<string> {
  const files = await readZipText(buffer, (n) => n === 'word/document.xml');
  const xml = files['word/document.xml'];
  if (xml === undefined) throw new ZipError('This is not a Word document.');
  return documentText(xml);
}

/** Text from an HTML page (a Mathpix export): paragraphs and line breaks become new lines. */
export function htmlText(html: string): string {
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  return xmlText(
    body
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' '),
  );
}
