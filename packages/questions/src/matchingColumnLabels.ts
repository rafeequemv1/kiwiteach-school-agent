/** Split before roman row labels like "(ii) …".
 * Require whitespace (or start) before "(" so oxidation states glued to names
 * — e.g. zincate(II), cobalt(III) — are not treated as list labels.
 */
const ROMAN_LABEL_SPLIT = /(?:^|(?<=\s))(?=\((?:iii|ii|iv|vi|ix|i{1,3}|v|x)\)(?:\s+|$))/i;
/** Uppercase roman dots: `I. …` / `II. …` (KATTAR List-II style). */
const UPPER_ROMAN_DOT_LABEL_SPLIT = /(?:^|\n)\s*(?=(?:IV|III|II|I)\.\s)/;
/** Split before (b)–(d); space after the label is optional (PDF imports often run items together). */
const ALPHA_LABEL_SPLIT = /\s*(?=\([a-d]\)(?:\s|\$|[A-Za-z]))/i;
/** Generated match stems often use `A. …` / `1. …` instead of `(A)` / `(1)`. */
const ALPHA_DOT_LABEL_SPLIT = /(?:^|\n)\s*(?=[A-D]\.\s)/;
const NUMERIC_DOT_LABEL_SPLIT = /(?:^|\n)\s*(?=[1-9]\d?\.\s)/;

/** Count row labels embedded in one blob (collapsed column arrays). */
export function countMatchingRowLabels(text: string, kind: 'alpha' | 'roman'): number {
  const re =
    kind === 'alpha'
      ? /\([a-d]\)/gi
      : // leading / spaced "(ii)" only — not metal(II) oxidation states
        /(?:^|(?<=\s))\((?:iii|ii|iv|vi|ix|i{1,3}|v|x)\)(?:\s+|$)/gi;
  const m = (text || '').match(re);
  return m ? m.length : 0;
}

/** If a stored cell holds multiple labelled items, split into one row per item. */
export function expandCollapsedMatchingColumn(
  items: string[],
  labelKind: 'alpha' | 'roman' | 'pq' | 'numeric',
): string[] {
  const out: string[] = [];
  for (const item of items) {
    const trimmed = (item || '').trim();
    if (!trimmed) continue;
    const parts = parseMatchingListItems(trimmed, labelKind);
    out.push(...(parts.length > 1 ? parts : [trimmed]));
  }
  return out;
}

/** Column/List headers may be spaced (`List I`) or hyphenated (`List-I`). */
function columnHeaderRe(prefix: 'Column' | 'List', label: string, flags = 'gi'): RegExp {
  return new RegExp(`${prefix}[-\\s]+${label}\\b`, flags);
}

export function findColumnHeaderIndex(
  text: string,
  prefix: 'Column' | 'List',
  label: string,
  fromIndex = 0,
): number {
  const re = columnHeaderRe(prefix, label, 'gi');
  re.lastIndex = fromIndex;
  const m = re.exec(text);
  return m ? m.index : -1;
}

/** All header start indexes (intro sentences often mention Column/List I before the real block). */
export function findAllColumnHeaderIndexes(
  text: string,
  prefix: 'Column' | 'List',
  label: string,
): number[] {
  const re = columnHeaderRe(prefix, label, 'gi');
  const out: number[] = [];
  let m: RegExpExecArray | null;
  for (m = re.exec(text); m !== null; m = re.exec(text)) out.push(m.index);
  return out;
}

/** Split list bodies on row labels only — avoids breaking on (en), (CO), etc. inside formulas. */
export function parseMatchingListItems(
  body: string,
  labelKind: 'alpha' | 'roman' | 'pq' | 'numeric',
): string[] {
  const text = (body || '').trim();
  if (!text) return [];
  const splitRe =
    labelKind === 'roman'
      ? /\((?:iii|ii|iv|vi|ix|i{1,3}|v|x)\)/i.test(text)
        ? ROMAN_LABEL_SPLIT
        : UPPER_ROMAN_DOT_LABEL_SPLIT
      : labelKind === 'alpha'
        ? /\([a-d]\)/i.test(text)
          ? ALPHA_LABEL_SPLIT
          : ALPHA_DOT_LABEL_SPLIT
        : labelKind === 'numeric'
          ? /(?:^|[\s,;])\([1-9]\d?\)\s/.test(text)
            ? /\s*(?=\([1-9]\d?\)\s)/
            : NUMERIC_DOT_LABEL_SPLIT
          : /\s*(?=\([P-Z]\)\s)/;
  return text
    .split(splitRe)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function detectColALabelKind(text: string): 'alpha' | 'pq' {
  if (/\([a-d]\)/i.test(text)) return 'alpha';
  if (/\([P-Z]\)/.test(text)) return 'pq';
  return 'alpha';
}

export function detectColBLabelKind(text: string): 'roman' | 'numeric' | 'pq' {
  const t = text || '';
  // Prefer numeric when (1)(2)(3) look like list labels (space after).
  // Oxidation states like nickel(0) / zincate(II) must not force roman mode.
  if (/(?:^|[\s,;])\([1-9]\d?\)\s+\S/m.test(t) || /^\([1-9]\d?\)\s+\S/m.test(t)) {
    return 'numeric';
  }
  if (/(?:^|[\s,;])\((?:iii|ii|iv|vi|ix|i{1,3}|v|x)\)\s+\S/im.test(t)) return 'roman';
  if (/(?:^|[\s\n,;])(?:IV|III|II|I)\.\s+\S/m.test(t)) return 'roman';
  if (/\b(?:iii|ii|iv|vi|ix|i{1,3}|v|x)\.\s+\S/i.test(t)) return 'roman';
  if (/\([1-9]\d?\)/.test(t) || /\b[1-9]\d?\.\s+\S/.test(t)) return 'numeric';
  // NEET papers: Column B defaults to 1–4, not P/Q/R/S.
  return 'numeric';
}

export type ExtractedMatchingColumns = {
  stem: string;
  colA: string[];
  colB: string[];
  headerLeft: string;
  headerRight: string;
  colALabelKind: 'alpha' | 'pq';
  colBLabelKind: 'roman' | 'numeric' | 'pq';
};

export function inferMatchingHeaders(raw: string): { left: string; right: string } | null {
  const t = (raw || '').replace(/<br\s*\/?>/gi, '\n');
  if (/\bList[- ]+I\b/i.test(t)) return { left: 'List I', right: 'List II' };
  if (/\bColumn[- ]+I\b/i.test(t)) return { left: 'Column I', right: 'Column II' };
  if (/\bColumn[- ]+A\b/i.test(t)) return { left: 'Column A', right: 'Column B' };
  return null;
}

/** Strip LaTeX table chrome from a single cell. */
export function cleanLatexTableCell(cell: string): string {
  return (cell || '')
    .replace(/\\hline\b/gi, '')
    .replace(/\\cline\{[^}]*\}/gi, '')
    .replace(/\\toprule\b/gi, '')
    .replace(/\\midrule\b/gi, '')
    .replace(/\\bottomrule\b/gi, '')
    .replace(/\\textbf\{([^}]*)\}/gi, '$1')
    .replace(/\\mathrm\{([^}]*)\}/gi, '$1')
    .replace(/\\text\{([^}]*)\}/gi, '$1')
    .replace(/\\ /g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isLatexTableHeaderRow(left: string, right: string): boolean {
  const joined = `${left} ${right}`;
  return (
    /\\textbf/i.test(joined) ||
    /\bColumn\s+(?:I|II|A|B)\b/i.test(joined) ||
    /\bList\s+(?:I|II)\b/i.test(joined)
  );
}

/**
 * CSV/JSON imports often store LaTeX row breaks as the three characters `\\n`
 * instead of `\\` + a real newline. Splitting on `\\` then leaves an orphan `n`
 * that alpha-label expansion turns into phantom `(a) n` rows.
 */
export function normalizeLatexTabularRowBreaks(block: string): string {
  return (
    (block || '')
      // `\\n` before the next row / rule / end — not `\\neq`, `\\nu`, etc.
      .replace(/\\\\n(?=\s*(?:\(|\\(?:mid|top|bottom)rule\b|\\hline\b|\\end\b|$))/g, '\\\\\n')
      .replace(/^n(?=\s*\()/gm, '')
  );
}

/** Drop orphan cells left by bad `\\n` row breaks (lone "n"). */
export function isOrphanLatexRowBreakArtifact(cell: string): boolean {
  return /^(?:n)$/i.test((cell || '').trim());
}

/**
 * Normalize hyphenated List/Column headers so spaced regexes still match.
 * Keeps a readable form for display headers via inferMatchingHeaders.
 */
export function normalizeMatchingListHyphenHeaders(text: string): string {
  return (text || '').replace(/\b(List|Column)-(I{1,3}|IV|V|VI{0,3}|X|A|B|1|2)\b/gi, '$1 $2');
}

/** True when a Column A/B body looks like real match rows (not mid-sentence prose / raw LaTeX). */
export function looksLikeMatchingColumnBody(text: string): boolean {
  const t = (text || '').trim();
  if (!t) return false;
  if (/\\begin\{(?:tabular|array)\}/i.test(t)) return false;
  if (countMatchingRowLabels(t, 'alpha') >= 2) return true;
  if (countMatchingRowLabels(t, 'roman') >= 2) return true;
  if ((t.match(/(?:^|[\s,;])\([1-9]\d?\)\s+\S/gm) || []).length >= 2) return true;
  if ((t.match(/\([P-Z]\)/g) || []).length >= 2) return true;
  if ((t.match(/\b[pqrs]\.\s+\S/gi) || []).length >= 2) return true;
  if ((t.match(/\b(?:iii|ii|iv|vi|ix|i{1,3}|v|x)\.\s+\S/gi) || []).length >= 2) return true;
  if ((t.match(/(?:^|\n)\s*(?:IV|III|II|I)\.\s+\S/gm) || []).length >= 2) return true;
  if ((t.match(/(?:^|\n)\s*[A-D]\.\s+\S/gm) || []).length >= 2) return true;
  if ((t.match(/(?:^|\n)\s*[1-9]\d?\.\s+\S/gm) || []).length >= 2) return true;
  return false;
}
