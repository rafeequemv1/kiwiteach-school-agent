import katex from 'katex';
import 'katex/dist/katex.min.css';
import 'katex/contrib/mhchem';

/**
 * Text that is already clean (past papers we typed and checked ourselves):
 * formulas between $…$ or $$…$$ are drawn exactly as written, with none of the
 * repairs latexParser makes to pasted questions, which can break a correct
 * formula. Outside formulas it knows **bold**, line breaks and rows of
 * "a | b | c" as a table; everything else is plain text.
 */
const escapeHtml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const FORMULA = /\$\$([\s\S]*?)\$\$|\$([^$]*)\$/g;
/** Stand in for a formula while the text around it is read; never typed by people. */
const OPEN = '\ue000';
const CLOSE = '\ue001';
const HELD = /\ue000(\d+)\ue001/g;

function formula(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex.trim(), {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
    trust: false,
  });
}

const CELL = 'style="padding:4px 12px 4px 0;text-align:left;vertical-align:top"';

function table(lines: readonly string[]): string {
  const rows = lines.map((line, r) => {
    const tag = r === 0 ? 'th' : 'td';
    const cells = line.split(' | ').map((c) => `<${tag} ${CELL}>${c}</${tag}>`);
    return `<tr>${cells.join('')}</tr>`;
  });
  return `<table style="margin:8px 0;border-collapse:collapse">${rows.join('')}</table>`;
}

export function renderExact(text: string): string {
  const formulas: string[] = [];
  // Formulas are set aside first: a "|" or "**" inside one is not markup.
  const plain = text.replace(/\r/g, '').replace(FORMULA, (_m, block?: string, inline?: string) => {
    formulas.push(formula(block ?? inline ?? '', block !== undefined));
    return `${OPEN}${formulas.length - 1}${CLOSE}`;
  });
  const html = escapeHtml(plain).replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
  const lines = html.split('\n');
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    let end = i;
    while (lines[end]?.includes(' | ')) end += 1;
    if (end - i >= 2) {
      out.push(table(lines.slice(i, end)));
      i = end;
    } else {
      out.push(lines[i] ?? '', i < lines.length - 1 ? '<br />' : '');
      i += 1;
    }
  }
  return out.join('').replace(HELD, (_m, n: string) => formulas[Number(n)] ?? '');
}
