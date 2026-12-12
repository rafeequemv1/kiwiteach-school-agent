import { parsePseudoLatexAndMathAllowSafeHtml } from '@kiwiteach/questions/latex';
import { useMemo } from 'react';
import { stripLinks } from './clean-text';

/**
 * Text on a written paper exactly as the old question paper drew it
 * (src/utils/paperRich.tsx with allowSafeHtml for descriptive questions):
 * GitHub pipe tables become plain bordered tables, then the old LaTeX
 * shorthand renders with KaTeX ($…$, \(…\), \ce{…}, LaTeX commands, **bold**,
 * line breaks). Only allow-listed tags survive; links and pictures are taken
 * out first, as everywhere in the chat.
 */

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
const isSeparator = (line: string) => {
  const c = cells(line);
  return c.length > 0 && c.every((x) => /^:?-{3,}:?$/.test(x));
};
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** GitHub pipe tables in free text as HTML tables (the old descriptiveStemFormat). */
export function pipeTablesToHtml(text: string): string {
  if (!text.includes('|')) return text;
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const next = lines[i + 1];
    if (line.includes('|') && next && isSeparator(next) && cells(line).length >= 2) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? '').includes('|') && !isSeparator(lines[i] ?? '')) {
        const row = cells(lines[i] ?? '');
        while (row.length < head.length) row.push('');
        rows.push(row.slice(0, head.length));
        i += 1;
      }
      i -= 1;
      const th = head.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
      const body = rows
        .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
        .join('');
      out.push(
        `<table class="desc-exam-table"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`,
      );
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

export const paperRichHtml = (text: string) =>
  parsePseudoLatexAndMathAllowSafeHtml(pipeTablesToHtml(stripLinks(text)));

export function PaperRich({ text, className = '' }: { text: string; className?: string }) {
  const html = useMemo(() => paperRichHtml(text), [text]);
  return (
    <div
      className={`math-content ${className}`}
      // Escaped text, allow-listed tags and KaTeX output only (packages/questions latexParser).
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
