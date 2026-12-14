import katex from 'katex';
/** ESM entry, as in latexParser.ts: registers \ce for KaTeX (no CSS: this also runs on the server). */
import 'katex/contrib/mhchem';
import { restoreMissingLatexBackslashes } from './latexBackslashes';
import {
  normalizeCoordinationAndChemistryLatex,
  unwrapTextWrappedMathCommands,
  unwrapTextWrappedSymbolCommands,
} from './latexCommandCleanup';
import { preprocessLatex } from './latexPreprocess';
import {
  endOfBalancedGroup,
  KATEX_PAPER_MACROS,
  normalizeTriangleriangleTypo,
} from './latexSegments';

/**
 * Checks for stored question text (content format "latex", decision 0028):
 * plain text or Markdown with maths in `$…$` / `$$…$$` and chemistry in
 * mhchem `\ce{…}`. The same cleanup and KaTeX settings as the renderer, but
 * a math segment that does not render is reported instead of shown as text.
 * Usable on the server (no CSS, no DOM).
 */

/** The cleanup applied before text is stored: line endings and the renderer's typo fixes. */
export function normalizeQuestionText(text: string): string {
  let t = text.replace(/\r\n?/g, '\n').trim();
  t = normalizeTriangleriangleTypo(t);
  t = unwrapTextWrappedSymbolCommands(t);
  t = unwrapTextWrappedMathCommands(t);
  return normalizeCoordinationAndChemistryLatex(t);
}

interface Segment {
  tex: string;
  display: boolean;
}

/** Math segments of already preprocessed text; `unclosed` when a delimiter never closes. */
function segments(text: string): { found: Segment[]; unclosed: string | null } {
  const found: Segment[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && text[i + 1] === '$') {
      i += 2;
      continue;
    }
    const opener = text.startsWith('$$', i)
      ? { open: '$$', close: '$$', display: true }
      : ch === '$'
        ? { open: '$', close: '$', display: false }
        : text.startsWith('\\[', i)
          ? { open: '\\[', close: '\\]', display: true }
          : text.startsWith('\\(', i)
            ? { open: '\\(', close: '\\)', display: false }
            : null;
    if (opener) {
      const start = i + opener.open.length;
      let end = text.indexOf(opener.close, start);
      while (end > 0 && opener.close === '$' && text[end - 1] === '\\') {
        end = text.indexOf(opener.close, end + 1);
      }
      if (end === -1) return { found, unclosed: opener.open };
      found.push({ tex: text.slice(start, end), display: opener.display });
      i = end + opener.close.length;
      continue;
    }
    if (text.startsWith('\\ce{', i)) {
      const close = endOfBalancedGroup(text, i + 3);
      if (close === null) return { found, unclosed: '\\ce{' };
      found.push({ tex: text.slice(i, close + 1), display: false });
      i = close + 1;
      continue;
    }
    i++;
  }
  return { found, unclosed: null };
}

/** Why each math segment of `text` fails to render (empty when it all renders). */
export function mathErrors(text: string): string[] {
  if (!text) return [];
  const { found, unclosed } = segments(preprocessLatex(text));
  const errors: string[] = [];
  for (const s of found) {
    const tex = restoreMissingLatexBackslashes(normalizeTriangleriangleTypo(s.tex)).trim();
    if (!tex) continue;
    try {
      katex.renderToString(tex, {
        throwOnError: true,
        displayMode: s.display,
        trust: false,
        strict: false,
        macros: { ...KATEX_PAPER_MACROS },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${message.replace(/^KaTeX parse error: /, '')} in "${tex.slice(0, 60)}"`);
    }
  }
  if (unclosed) errors.push(`"${unclosed}" is never closed`);
  return errors;
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/**
 * The text a reader sees, for search and duplicate hashing: math wrappers
 * and commands dropped (`$\ce{H2O}$` → `H2O`, `10\,\text{kg}` → `10 kg`),
 * Unicode sub/superscripts as digits (H₂O → H2O). Used for duplicate
 * hashes and search terms; migration 0094's search triggers apply a simpler
 * SQL version of the same steps to the stored text.
 */
export function readableText(text: string): string {
  return text
    .replace(/\\(?:d?frac|tfrac|sqrt|left|right|quad|qquad)(?![a-zA-Z])/g, ' ')
    .replace(/\\[,;:! ]/g, ' ')
    .replace(/\\(?:ce|text|mathrm|textbf|mathbf|textit|operatorname)\s*\{/g, ' ')
    .replace(/\}\s*\{/g, ' / ')
    .replace(/[_^{]/g, '')
    .replace(/[}$\\]/g, ' ')
    .replace(/[₀-₉]/g, (c) => String(SUB.indexOf(c)))
    .replace(/[⁰¹²³⁴-⁹]/g, (c) => String(SUP.indexOf(c)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Characters in plain text that would be better written as LaTeX (m², 10⁵, H₂O, °C, ×). */
export const UNICODE_MATH = /[₀-₉⁰¹²³⁴-⁹⁺⁻°×÷±√∞≤≥≠≈→←↔αβγδεθλμπρσωΔΩ]/;
