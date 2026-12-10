/**
 * Document model shared by all free tools.
 *
 * Every tool turns its inputs into one ToolDoc. The same ToolDoc drives the on-page preview,
 * the PDF and Word downloads, plain-text copy and print, so what teachers see is what they get.
 */

export type ToolBlock =
  | { t: 'title'; text: string }
  | { t: 'subtitle'; text: string }
  | { t: 'h'; text: string }
  | { t: 'p'; text: string; bold?: boolean; italic?: boolean }
  /** A row of "Label: ______" fields (name, roll no, date…). Empty value prints a blank line. */
  | { t: 'fields'; items: Array<[label: string, value: string]> }
  | { t: 'ul' | 'ol'; items: string[] }
  /** A numbered question with optional options, marks and answer lines. */
  | { t: 'q'; n: number | string; text: string; options?: string[]; marks?: string; lines?: number }
  | { t: 'table'; head: string[]; rows: string[][]; widths?: number[] }
  | { t: 'lines'; count: number }
  /**
   * Square-ish cells for charts, bingo cards and ten frames. `cellMm` sets the printed cell height;
   * `shade` marks cells to fill lightly (headers, free spaces). Optional caption is printed above.
   */
  | {
      t: 'grid';
      cells: string[][];
      /** Cell width in mm (and height, unless cellHmm is set). */
      cellMm?: number;
      cellHmm?: number;
      fontPt?: number;
      shade?: boolean[][];
      /** Filled black squares (crosswords). */
      dark?: boolean[][];
      /** Small labels in the top-left corner of a cell (crossword numbers). */
      corner?: string[][];
      caption?: string;
    }
  | { t: 'note'; text: string }
  | { t: 'break' };

export type ToolDoc = {
  /** Download name without extension, e.g. "Science-quiz". */
  filename: string;
  blocks: ToolBlock[];
};

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** File-name safe slug: letters, digits and dashes. */
export function safeFilename(name: string, fallback = 'kiwiteach'): string {
  const s = String(name || '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return s || fallback;
}

/** Plain text version (for "Copy"). */
export function docToText(doc: ToolDoc): string {
  const out: string[] = [];
  for (const b of doc.blocks) {
    switch (b.t) {
      case 'title':
        out.push(b.text.toUpperCase(), '');
        break;
      case 'subtitle':
        out.push(b.text, '');
        break;
      case 'h':
        out.push('', b.text, '-'.repeat(Math.min(60, b.text.length)));
        break;
      case 'p':
      case 'note':
        out.push(b.text, '');
        break;
      case 'fields':
        out.push(b.items.map(([l, v]) => `${l}: ${v || '__________'}`).join('    '), '');
        break;
      case 'ul':
        for (const i of b.items) out.push(`• ${i}`);
        out.push('');
        break;
      case 'ol':
        b.items.forEach((i, k) => {
          out.push(`${k + 1}. ${i}`);
        });
        out.push('');
        break;
      case 'q':
        out.push(`${b.n}. ${b.text}${b.marks ? `  [${b.marks}]` : ''}`);
        (b.options || []).forEach((o, k) => {
          out.push(`   (${OPTION_LETTERS[k]}) ${o}`);
        });
        for (let i = 0; i < (b.lines || 0); i += 1)
          out.push('   ______________________________________________');
        out.push('');
        break;
      case 'table':
        if (b.head.length) {
          out.push(b.head.join(' | '));
          out.push(b.head.map(() => '---').join(' | '));
        }
        for (const r of b.rows) out.push(r.join(' | '));
        out.push('');
        break;
      case 'lines':
        for (let i = 0; i < b.count; i += 1)
          out.push('______________________________________________');
        out.push('');
        break;
      case 'grid':
        if (b.caption) out.push(b.caption);
        for (const r of b.cells) out.push(r.map((c) => (c || '__').padStart(4)).join(' '));
        out.push('');
        break;
      case 'break':
        out.push('', '='.repeat(40), '');
        break;
    }
  }
  return `${out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()}\n`;
}

export function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** HTML body for Word export and printing (inline styles so Word keeps them). */
export function docToHtml(doc: ToolDoc): string {
  const parts: string[] = [];
  const e = escapeHtml;
  for (const b of doc.blocks) {
    switch (b.t) {
      case 'title':
        parts.push(`<h1 style="font-size:20pt;text-align:center;margin:0 0 4pt">${e(b.text)}</h1>`);
        break;
      case 'subtitle':
        parts.push(
          `<p style="text-align:center;font-size:11pt;margin:0 0 10pt;color:#333">${e(b.text)}</p>`,
        );
        break;
      case 'h':
        parts.push(
          `<h2 style="font-size:13pt;margin:14pt 0 6pt;border-bottom:1px solid #999">${e(b.text)}</h2>`,
        );
        break;
      case 'p':
        parts.push(
          `<p style="margin:0 0 6pt${b.bold ? ';font-weight:bold' : ''}${b.italic ? ';font-style:italic' : ''}">${e(b.text)}</p>`,
        );
        break;
      case 'note':
        parts.push(`<p style="margin:0 0 6pt;font-size:9.5pt;color:#555">${e(b.text)}</p>`);
        break;
      case 'fields':
        parts.push(
          `<p style="margin:0 0 8pt">${b.items
            .map(([l, v]) => `<b>${e(l)}:</b> ${v ? e(v) : '____________________'}`)
            .join('&nbsp;&nbsp;&nbsp;&nbsp;')}</p>`,
        );
        break;
      case 'ul':
      case 'ol':
        parts.push(
          `<${b.t} style="margin:0 0 8pt">${b.items.map((i) => `<li>${e(i)}</li>`).join('')}</${b.t}>`,
        );
        break;
      case 'q': {
        const opts = (b.options || [])
          .map((o, k) => `<div style="margin-left:18pt">(${OPTION_LETTERS[k]}) ${e(o)}</div>`)
          .join('');
        const lines = Array.from(
          { length: b.lines || 0 },
          () => '<div style="border-bottom:1px solid #999;height:18pt;margin-left:18pt"></div>',
        ).join('');
        parts.push(
          `<div style="margin:0 0 9pt;page-break-inside:avoid"><div><b>${e(String(b.n))}.</b> ${e(b.text)}${
            b.marks ? `<span style="float:right">[${e(b.marks)}]</span>` : ''
          }</div>${opts}${lines}</div>`,
        );
        break;
      }
      case 'table':
        parts.push(
          `<table style="border-collapse:collapse;width:100%;margin:0 0 10pt;font-size:10pt">${
            b.head.length
              ? `<thead><tr>${b.head
                  .map(
                    (h) =>
                      `<th style="border:1px solid #666;padding:4pt;background:#eee;text-align:left">${e(h)}</th>`,
                  )
                  .join('')}</tr></thead>`
              : ''
          }<tbody>${b.rows
            .map(
              (r) =>
                `<tr>${r.map((c) => `<td style="border:1px solid #666;padding:4pt;vertical-align:top">${e(c)}</td>`).join('')}</tr>`,
            )
            .join('')}</tbody></table>`,
        );
        break;
      case 'lines':
        parts.push(
          Array.from(
            { length: b.count },
            () => '<div style="border-bottom:1px solid #999;height:20pt"></div>',
          ).join(''),
        );
        break;
      case 'grid': {
        const w = Math.round(((b.cellMm ?? 14) * 72) / 25.4);
        const h = Math.round(((b.cellHmm ?? b.cellMm ?? 14) * 72) / 25.4);
        parts.push(
          `${b.caption ? `<p style="margin:8pt 0 4pt;font-weight:bold">${e(b.caption)}</p>` : ''}<table style="border-collapse:collapse;margin:0 auto 10pt;font-size:${b.fontPt ?? 12}pt;page-break-inside:avoid">${b.cells
            .map(
              (r, ri) =>
                `<tr>${r
                  .map(
                    (c, ci) =>
                      `<td style="border:1px solid #444;height:${h}pt;width:${w}pt;text-align:center;vertical-align:middle${
                        b.dark?.[ri]?.[ci]
                          ? ';background:#222'
                          : b.shade?.[ri]?.[ci]
                            ? ';background:#e8eaf3;font-weight:bold'
                            : ''
                      }">${b.corner?.[ri]?.[ci] ? `<sup style="font-size:7pt;float:left">${e(b.corner[ri][ci])}</sup>` : ''}${e(c).replace(/\n/g, '<br>')}</td>`,
                  )
                  .join('')}</tr>`,
            )
            .join('')}</table>`,
        );
        break;
      }
      case 'break':
        parts.push('<br style="page-break-before:always" clear="all">');
        break;
    }
  }
  return parts.join('\n');
}

/** Full Word-compatible document (.doc opens in Word, Google Docs and LibreOffice). */
export function docToWordHtml(doc: ToolDoc): string {
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(
    doc.filename,
  )}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.35}@page{size:A4;margin:2cm}</style></head><body>${docToHtml(
    doc,
  )}</body></html>`;
}

/** CSV for the first table in the document (rubrics, comment lists, blueprints). */
export function docTableToCsv(doc: ToolDoc): string | null {
  const table = doc.blocks.find((b): b is Extract<ToolBlock, { t: 'table' }> => b.t === 'table');
  if (!table) return null;
  const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return `${[...(table.head.length ? [table.head] : []), ...table.rows]
    .map((r) => r.map((c) => cell(String(c))).join(','))
    .join('\r\n')}\r\n`;
}
