/**
 * Stem truncation + column recovery for printed question papers (Result screen + LaTeX lab).
 */

import {
  extractMatchingColumnsFromQuestionText,
  matchingStemTextForPaper,
} from './matchingColumnExtract';
import {
  countMatchingRowLabels,
  expandCollapsedMatchingColumn,
  inferMatchingHeaders,
  isOrphanLatexRowBreakArtifact,
  looksLikeMatchingColumnBody,
} from './matchingColumnLabels';

/** True for stored types `matching` / `match` (generated papers mix both). */
export function isMatchingQuestionType(type: string | null | undefined): boolean {
  const t = String(type || '')
    .toLowerCase()
    .trim();
  return t === 'matching' || t === 'match';
}

/** Row labels for matching tables: P, Q, R, S, … (aligns with typical option keying). */
export function matchingRowLetter(index: number): string {
  return String.fromCharCode(80 + Math.max(0, index));
}

export const ROMAN_ROW_SUFFIX = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'] as const;

/** True when stored column text already starts with a row label like (a), (1), (iii), or p. / i. */
export function matchingCellHasLeadingLabel(cell: string): boolean {
  // Allow an optional leading $ so labels inside inline math like "$(A) ...$" still count.
  const t = (cell || '').trim().replace(/^\$/, '');
  return (
    /^\((?:[a-d]|[P-Z]|[1-9]\d?|i{1,3}|iv|vi|ix|v|x)\)\s*/i.test(t) ||
    /^[a-d]\.\s+/i.test(t) ||
    /^[P-Z]\.\s+/.test(t) ||
    /^[1-9]\d?\.\s+/.test(t) ||
    /^(?:iii|ii|iv|vi|ix|i{1,3}|v|x)\.\s+/i.test(t)
  );
}

/** Fallback row label for column A cells (matches option keys like (A)-(D)). */
export function matchingColARowLabel(index: number, kind: 'alpha' | 'pq' = 'alpha'): string {
  return kind === 'alpha' ? String.fromCharCode(65 + index) : matchingRowLetter(index);
}

/** Fallback row label for column B cells. */
export function matchingColBRowLabel(
  index: number,
  kind: 'roman' | 'pq' | 'numeric' = 'numeric',
): string {
  if (kind === 'roman') return ROMAN_ROW_SUFFIX[index] ?? String(index + 1);
  if (kind === 'numeric') return String(index + 1);
  return matchingRowLetter(index);
}

/** One matching table cell for print/measure HTML — skip extra (P)/(i) when label is in the cell. */
export function matchingTableCellHtml(
  cell: string,
  fallbackLabel: string,
  renderMath: (text: string) => string,
): string {
  const trimmed = (cell || '').trim();
  if (!trimmed) return `(${fallbackLabel})`;
  if (matchingCellHasLeadingLabel(trimmed)) return renderMath(trimmed);
  return `(${fallbackLabel}) ${renderMath(trimmed)}`;
}

/** Hairline matching table for generated-paper measure HTML (no outer box, no vertical rules). */
export function matchingPaperTableInnerHtml(
  colA: string[],
  colB: string[],
  headerLeft: string,
  headerRight: string,
  colALabelKind: 'alpha' | 'pq',
  colBLabelKind: 'roman' | 'numeric' | 'pq',
  renderMath: (text: string) => string,
): string {
  const rows = colA
    .map((ca, i) => {
      const left = matchingTableCellHtml(ca, matchingColARowLabel(i, colALabelKind), renderMath);
      const right = matchingTableCellHtml(
        colB[i] || '',
        matchingColBRowLabel(i, colBLabelKind),
        renderMath,
      );
      return `<tr style="border-bottom:${i === colA.length - 1 ? '0.7pt solid #888' : '0.35pt solid #e4e4e7'};"><td style="padding:1px 10px 2px 0;border:none;color:#000;vertical-align:top;">${left}</td><td style="padding:1px 10px 2px 0;border:none;color:#000;vertical-align:top;">${right}</td></tr>`;
    })
    .join('');
  return `<table class="match-exam-table" style="width:100%;border-collapse:collapse;margin:2px 0 3px;font-size:0.9em;color:#000;border:none;background:transparent;"><thead><tr style="border-bottom:0.7pt solid #888;background:transparent;"><th style="text-align:left;width:50%;padding:1px 10px 3px 0;border:none;color:#000;font-weight:600;">${headerLeft}</th><th style="text-align:left;width:50%;padding:1px 10px 3px 0;border:none;color:#000;font-weight:600;">${headerRight}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

export type MatchingPaperResolved = {
  colA: string[];
  colB: string[];
  stemForPaper: string;
  headerLeft: string;
  headerRight: string;
  colALabelKind: 'alpha' | 'pq';
  colBLabelKind: 'roman' | 'numeric' | 'pq';
};

/** Stored column arrays from bad splits (e.g. on "(en)" inside formulas) — prefer stem recovery. */
function matchingColumnsLookCorrupted(colA: string[], colB: string[], rawText: string): boolean {
  // Extra unmatched options in one column (e.g. 4 vs 5) are normal; large skew is not.
  if (Math.abs(colA.length - colB.length) > 2) return true;
  if (colA.length === 1 && countMatchingRowLabels(colA[0] ?? '', 'alpha') > 1) return true;
  if (colB.length === 1 && countMatchingRowLabels(colB[0] ?? '', 'roman') > 1) return true;
  const cells = [...colA, ...colB];
  if (cells.some((c) => /\\begin\{(?:tabular|array)\}/i.test(c || ''))) return true;
  if (
    cells.some((c) => {
      const t = (c || '').trim();
      return (
        /^_\d+\}/.test(t) || /^\}\]/.test(t) || (/\$\\?\[?\\mathrm\{/.test(t) && !/\}\]/.test(t))
      );
    })
  ) {
    return true;
  }
  // Hydrate artifact: single prose cell + no real row labels (mid-sentence Column I/II split).
  if (
    colA.length <= 1 &&
    colB.length <= 1 &&
    !looksLikeMatchingColumnBody(colA.join(' ')) &&
    !looksLikeMatchingColumnBody(colB.join(' '))
  ) {
    if (/\\begin\{(?:tabular|array)\}/i.test(rawText)) return true;
    if (/\bColumn\s+I\b/i.test(rawText) && /\bColumn\s+II\b/i.test(rawText)) return true;
  }
  const textHasAlpha = /\([a-d]\)/i.test(rawText);
  const storedHasPQ = colA.some((c) => /^\([P-Z]\)/i.test((c || '').trim()));
  if (textHasAlpha && storedHasPQ) return true;
  const extracted = extractMatchingColumnsFromQuestionText(rawText);
  if (extracted) {
    if (extracted.colA.length !== colA.length || extracted.colB.length !== colB.length) return true;
  }
  return false;
}

function finalizeMatchingColumns(
  colA: string[],
  colB: string[],
  colALabelKind: 'alpha' | 'pq',
  colBLabelKind: 'roman' | 'numeric' | 'pq',
): { colA: string[]; colB: string[] } {
  const aKind = colALabelKind === 'alpha' ? 'alpha' : 'pq';
  const bKind =
    colBLabelKind === 'roman' ? 'roman' : colBLabelKind === 'numeric' ? 'numeric' : 'pq';
  const expandedA = expandCollapsedMatchingColumn(colA, aKind).filter(
    (c) => !isOrphanLatexRowBreakArtifact(c),
  );
  const expandedB = expandCollapsedMatchingColumn(colB, bKind).filter(
    (c) => !isOrphanLatexRowBreakArtifact(c),
  );
  const n = Math.max(expandedA.length, expandedB.length);
  return {
    colA: expandedA.slice(0, n),
    colB: expandedB.slice(0, n),
  };
}

export function resolveMatchingPaperColumns(q: {
  text?: string;
  columnA?: string[];
  columnB?: string[];
  column_a?: string[];
  column_b?: string[];
}): MatchingPaperResolved | null {
  const rawText = String(q.text || '');
  const fromA = q.columnA || q.column_a;
  const fromB = q.columnB || q.column_b;
  const inferredHeaders = inferMatchingHeaders(rawText);
  const extracted = extractMatchingColumnsFromQuestionText(rawText);
  if (fromA?.length && fromB?.length && !matchingColumnsLookCorrupted(fromA, fromB, rawText)) {
    const colALabelKind = fromA.some(
      (c) => /^\$?\([a-d]\)/i.test((c || '').trim()) || /^[A-D]\.\s/.test((c || '').trim()),
    )
      ? 'alpha'
      : fromA.some(
            (c) => /^\$?\([P-Z]\)/.test((c || '').trim()) || /^[P-Z]\.\s/.test((c || '').trim()),
          )
        ? 'pq'
        : 'alpha'; // NEET default: A–D (not P/Q/R/S)
    // Prefer numeric (1)(2)(3)(4) over roman — IUPAC names often contain (II)/(III).
    const colBLabelKind = fromB.some(
      (c) => /^\$?\([1-9]\d?\)/.test((c || '').trim()) || /^[1-9]\d?\.\s/.test((c || '').trim()),
    )
      ? 'numeric'
      : fromB.some(
            (c) =>
              /^\$?\((?:iii|ii|iv|vi|ix|i{1,3}|v|x)\)(?:\s|$)/i.test((c || '').trim()) ||
              /^(?:IV|III|II|I|iv|iii|ii|i)\.\s/.test((c || '').trim()),
          )
        ? 'roman'
        : 'numeric'; // NEET default: 1–4
    const { colA, colB } = finalizeMatchingColumns(fromA, fromB, colALabelKind, colBLabelKind);
    return {
      colA,
      colB,
      stemForPaper: matchingStemTextForPaper(rawText),
      headerLeft: inferredHeaders?.left ?? 'Column A',
      headerRight: inferredHeaders?.right ?? 'Column B',
      colALabelKind,
      colBLabelKind,
    };
  }
  if (!extracted) return null;
  const { colA, colB } = finalizeMatchingColumns(
    extracted.colA,
    extracted.colB,
    extracted.colALabelKind,
    extracted.colBLabelKind,
  );
  return {
    colA,
    colB,
    stemForPaper: extracted.stem,
    headerLeft: extracted.headerLeft,
    headerRight: extracted.headerRight,
    colALabelKind: extracted.colALabelKind,
    colBLabelKind: extracted.colBLabelKind,
  };
}

/** Fill missing or corrupted columnA/columnB on loaded test rows from stem text. */
export function hydrateQuestionMatchingColumns<
  T extends {
    text?: string;
    type?: string;
    columnA?: string[];
    columnB?: string[];
    column_a?: string[];
    column_b?: string[];
  },
>(q: T): T {
  const fromA = q.columnA || q.column_a;
  const fromB = q.columnB || q.column_b;
  const looksMatching =
    isMatchingQuestionType(q.type) ||
    Boolean(fromA?.length && fromB?.length) ||
    /\\begin\{(?:tabular|array)\}/i.test(String(q.text || ''));
  if (!looksMatching) return q;
  const resolved = resolveMatchingPaperColumns(q);
  if (!resolved) return q;
  if (
    fromA?.length &&
    fromB?.length &&
    !matchingColumnsLookCorrupted(fromA, fromB, String(q.text || '')) &&
    fromA.length === resolved.colA.length &&
    fromB.length === resolved.colB.length
  ) {
    return q;
  }
  return {
    ...q,
    columnA: resolved.colA,
    columnB: resolved.colB,
    column_a: resolved.colA,
    column_b: resolved.colB,
  };
}
