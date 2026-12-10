/**
 * Stem truncation + column recovery for printed question papers (Result screen + LaTeX lab).
 */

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
function countMatchingRowLabels(text: string, kind: 'alpha' | 'roman'): number {
  const re =
    kind === 'alpha'
      ? /\([a-d]\)/gi
      : // leading / spaced "(ii)" only — not metal(II) oxidation states
        /(?:^|(?<=\s))\((?:iii|ii|iv|vi|ix|i{1,3}|v|x)\)(?:\s+|$)/gi;
  const m = (text || '').match(re);
  return m ? m.length : 0;
}

/** If a stored cell holds multiple labelled items, split into one row per item. */
function expandCollapsedMatchingColumn(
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

function findColumnHeaderIndex(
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
function findAllColumnHeaderIndexes(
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
function parseMatchingListItems(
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

function detectColALabelKind(text: string): 'alpha' | 'pq' {
  if (/\([a-d]\)/i.test(text)) return 'alpha';
  if (/\([P-Z]\)/.test(text)) return 'pq';
  return 'alpha';
}

function detectColBLabelKind(text: string): 'roman' | 'numeric' | 'pq' {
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

/**
 * When columnA/columnB arrays exist, question text often repeats those lists after a
 * "Column A" / "Column I" header. The paper layout shows a single table instead.
 */
export function matchingStemTextForPaper(raw: string): string {
  let t = (raw || '').replace(/<br\s*\/?>/gi, '\n').trim();
  if (!t) return t;
  t = t.replace(/\\n(?=\s*Column[- ]+[AB]\b)/gi, '\n');
  t = t.replace(/\\n(?=\s*Column[- ]+[IVX]+\b)/gi, '\n');
  t = t.replace(/\\n(?=\s*List[- ]+(?:[IVX]+|[12])\b)/gi, '\n');
  // Markdown bold headers: **Column A**, **List I**, **List-I**, etc.
  t = t.replace(/\*{1,2}(Column[- ]+[ABIVX0-9]+|List[- ]+[IVX12]+)\*{1,2}/gi, '$1');
  let cut = t.length;
  const blockStarts = [
    /\r?\n\s*Column[- ]+A\b[\s\S]*$/i,
    /\r?\n\s*Column[- ]+I\b[\s\S]*$/i,
    /\r?\n\s*Column[- ]+II\b[\s\S]*$/i,
    /\r?\n\s*Column[- ]+1\b[\s\S]*$/i,
    /\r?\n\s*List[- ]+I\b[\s\S]*$/i,
    /\r?\n\s*List[- ]+II\b[\s\S]*$/i,
    /\r?\n\s*\d+\.\s+.+\s*---\s*\([a-z]+\)/i,
    /(?:^|\n)\s*\|[^\n]*List[- ]*I[^\n]*\|[^\n]*$/im,
    /\\begin\{tabular\}[\s\S]*$/i,
    /(?:\$\$\s*)?\\begin\{array\}[\s\S]*$/i,
  ];
  for (const re of blockStarts) {
    const m = re.exec(t);
    if (m && m.index !== undefined && m.index < cut) cut = m.index;
  }
  if (cut < t.length) {
    return t
      .slice(0, cut)
      .replace(/[:\s\u3000]+$/g, '')
      .trim();
  }
  return t;
}

type ExtractedMatchingColumns = {
  stem: string;
  colA: string[];
  colB: string[];
  headerLeft: string;
  headerRight: string;
  colALabelKind: 'alpha' | 'pq';
  colBLabelKind: 'roman' | 'numeric' | 'pq';
};

function inferMatchingHeaders(raw: string): { left: string; right: string } | null {
  const t = (raw || '').replace(/<br\s*\/?>/gi, '\n');
  if (/\bList[- ]+I\b/i.test(t)) return { left: 'List I', right: 'List II' };
  if (/\bColumn[- ]+I\b/i.test(t)) return { left: 'Column I', right: 'Column II' };
  if (/\bColumn[- ]+A\b/i.test(t)) return { left: 'Column A', right: 'Column B' };
  return null;
}

/** Rays/CSV style: `1. Mustard --- (i) Zygomorphic …` */
function extractInlineDashMatching(raw: string): ExtractedMatchingColumns | null {
  const lines = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .split(/\r?\n/)
    .map((l) => l.trim());
  const stemLines: string[] = [];
  const colA: string[] = [];
  const colB: string[] = [];
  const rowRe = /^\d+\.\s*(.+?)\s*---\s*\(([a-z]+)\)\s*(.+)$/i;
  let found = false;
  for (const line of lines) {
    if (!line) continue;
    const m = line.match(rowRe);
    if (m) {
      found = true;
      colA.push(m[1].trim());
      colB.push(`(${m[2]}) ${m[3].trim()}`);
      continue;
    }
    if (!found) stemLines.push(line);
    else if (/^choose the correct/i.test(line)) break;
  }
  if (!found || colA.length === 0 || colB.length === 0) return null;
  return {
    stem: stemLines.join('\n').replace(/:\s*$/, '').trim(),
    colA,
    colB,
    headerLeft: 'List I',
    headerRight: 'List II',
    colALabelKind: 'alpha',
    colBLabelKind: 'numeric',
  };
}

/** Strip LaTeX table chrome from a single cell. */
function cleanLatexTableCell(cell: string): string {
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

function isLatexTableHeaderRow(left: string, right: string): boolean {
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
function normalizeLatexTabularRowBreaks(block: string): string {
  return (
    (block || '')
      // `\\n` before the next row / rule / end — not `\\neq`, `\\nu`, etc.
      .replace(/\\\\n(?=\s*(?:\(|\\(?:mid|top|bottom)rule\b|\\hline\b|\\end\b|$))/g, '\\\\\n')
      .replace(/^n(?=\s*\()/gm, '')
  );
}

/** Drop orphan cells left by bad `\\n` row breaks (lone "n"). */
function isOrphanLatexRowBreakArtifact(cell: string): boolean {
  return /^(?:n)$/i.test((cell || '').trim());
}

/**
 * Normalize hyphenated List/Column headers so spaced regexes still match.
 * Keeps a readable form for display headers via inferMatchingHeaders.
 */
function normalizeMatchingListHyphenHeaders(text: string): string {
  return (text || '').replace(/\b(List|Column)-(I{1,3}|IV|V|VI{0,3}|X|A|B|1|2)\b/gi, '$1 $2');
}

/** GFM pipe table: | A. | left | I. | right | */
function extractMatchingFromMarkdownPipeTable(raw: string): ExtractedMatchingColumns | null {
  // Mid-line dumps like `… IV. 20| List-I | | List-II | |` — split so the table starts on `|`.
  const normalized = (raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/([^\n|])(\|\s*List[- ]*I\b)/gi, '$1\n$2');
  const lines = normalized.split(/\r?\n/);
  const tableLines: string[] = [];
  let tableStart = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!/^\|/.test(line) || !/\|/.test(line.slice(1))) {
      if (tableLines.length >= 2) break;
      tableLines.length = 0;
      tableStart = -1;
      continue;
    }
    if (tableStart < 0) tableStart = i;
    tableLines.push(line);
  }
  if (tableLines.length < 2) return null;

  const parseRow = (line: string): string[] =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());

  const rows = tableLines
    .map(parseRow)
    .filter((cells) => cells.length >= 2 && !cells.every((c) => /^:?-{2,}:?$/.test(c)));
  if (rows.length < 2) return null;

  let dataRows = rows;
  let headerLeft = 'List I';
  let headerRight = 'List II';
  const first = rows[0];
  const looksHeader =
    /list|column/i.test(first.join(' ')) || first.every((c) => !c || /^(?:list|column)/i.test(c));
  if (looksHeader) {
    const nonEmpty = first.filter(Boolean);
    if (nonEmpty[0]) headerLeft = nonEmpty[0].replace(/\s*\(.*?\)\s*$/, '').trim() || headerLeft;
    if (nonEmpty[1]) headerRight = nonEmpty[1].replace(/\s*\(.*?\)\s*$/, '').trim() || headerRight;
    // 4-col header: List-I | | List-II | |
    if (nonEmpty.length >= 2 && first.length >= 4) {
      headerLeft = (first[0] || nonEmpty[0]).trim() || headerLeft;
      headerRight = (first[2] || nonEmpty[1]).trim() || headerRight;
    }
    dataRows = rows.slice(1);
  }

  const colA: string[] = [];
  const colB: string[] = [];
  for (const cells of dataRows) {
    if (cells.length >= 4) {
      const left = [cells[0], cells[1]].filter(Boolean).join(' ').trim();
      const right = [cells[2], cells[3]].filter(Boolean).join(' ').trim();
      if (left) colA.push(left);
      if (right) colB.push(right);
    } else if (cells.length >= 2) {
      if (cells[0]) colA.push(cells[0]);
      if (cells[1]) colB.push(cells[1]);
    }
  }
  if (colA.length === 0 || colB.length === 0) return null;

  // Always strip List/Column dumps + jumbled duplicates before the pipe table.
  const before = tableStart > 0 ? lines.slice(0, tableStart).join('\n') : '';
  const stem = before
    .replace(/\bList[- ]+I\b[\s\S]*$/i, '')
    .replace(/\bColumn[- ]+(?:A|I)\b[\s\S]*$/i, '')
    .replace(/[:\s\u3000]+$/g, '')
    .trim();

  const aBlob = colA.join('\n');
  const bBlob = colB.join('\n');
  return {
    stem: stem || matchingStemTextForPaper(raw),
    colA,
    colB,
    headerLeft: headerLeft.replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim() || 'List I',
    headerRight: headerRight.replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim() || 'List II',
    colALabelKind: detectColALabelKind(aBlob),
    colBLabelKind: detectColBLabelKind(bBlob),
  };
}

/**
 * KATTAR-style interleaved dump:
 * List-I / List-II headers, then A. … I. … B. … II. …
 */
function extractInterleavedListMatching(raw: string): ExtractedMatchingColumns | null {
  const t = normalizeMatchingListHyphenHeaders((raw || '').replace(/<br\s*\/?>/gi, '\n'));
  const headerRe = /\bList[- ]+I\b/i;
  const hm = headerRe.exec(t);
  if (!hm || hm.index === undefined) return null;
  const stem = t
    .slice(0, hm.index)
    .replace(/[:\s\u3000]+$/g, '')
    .trim();
  let body = t.slice(hm.index);
  // Prefer content before a second prose/markdown duplicate.
  const dup = body.search(/\n\s*List[- ]+I\b[\s\S]*?\bA\.\s/i);
  if (dup > 20) body = body.slice(0, dup);
  body = body.replace(/\n\s*\|[^\n]*\|[\s\S]*$/m, '').trim();

  const tokenRe =
    /(?:^|\n)\s*((?:[A-D]|IV|III|II|I)\.)\s*([^\n]*?)(?=(?:\n\s*(?:[A-D]|IV|III|II|I)\.)|$)/gi;
  const colA: string[] = [];
  const colB: string[] = [];
  let m: RegExpExecArray | null;
  for (m = tokenRe.exec(body); m !== null; m = tokenRe.exec(body)) {
    const label = m[1].toUpperCase();
    const text = (m[2] || '').trim();
    const cell = text ? `${m[1]} ${text}` : m[1];
    if (/^[A-D]\.$/.test(label)) colA.push(cell);
    else if (/^(?:IV|III|II|I)\.$/.test(label)) colB.push(cell);
  }
  if (colA.length < 2 || colB.length < 2) return null;
  return {
    stem,
    colA,
    colB,
    headerLeft: 'List I',
    headerRight: 'List II',
    colALabelKind: 'alpha',
    colBLabelKind: 'numeric',
  };
}

/**
 * LaTeX \begin{tabular} / \begin{array} blocks from CSV/forged match questions.
 * Prefer this over prose "Column I … Column II" splits (those often match mid-sentence).
 */
function extractMatchingFromLatexTabular(raw: string): ExtractedMatchingColumns | null {
  const tabMatch =
    raw.match(/\\begin\{tabular\}[\s\S]*?\\end\{tabular\}/i) ||
    raw.match(/(?:\$\$\s*)?\\begin\{array\}[\s\S]*?\\end\{array\}(?:\s*\$\$)?/i);
  if (!tabMatch) return null;
  const block = tabMatch[0];
  const stem = raw
    .slice(0, raw.indexOf(block))
    .replace(/\$\$\s*$/g, '')
    .replace(/[:\s\u3000]+$/g, '')
    .trim();
  const rows = normalizeLatexTabularRowBreaks(block)
    .replace(/\\begin\{(?:tabular|array)\}(?:\[[^\]]*\])?\{[^}]*\}/gi, '')
    .replace(/\\end\{(?:tabular|array)\}/gi, '')
    .replace(/\$\$/g, '')
    .split(/\\\\/g)
    .map((r) => r.replace(/^n(?=\s*\()/i, '').trim())
    .filter(
      (r) =>
        r &&
        !/^\\(?:top|mid|bottom)rule$/i.test(r) &&
        !/^\\hline$/i.test(r) &&
        !isOrphanLatexRowBreakArtifact(r),
    );
  const colA: string[] = [];
  const colB: string[] = [];
  for (const row of rows) {
    const parts = row.split('&').map((p) => cleanLatexTableCell(p));
    if (parts.length < 2) continue;
    const left = parts[0];
    const right = parts[1];
    if (!left && !right) continue;
    if (isLatexTableHeaderRow(left, right)) continue;
    if (left && !isOrphanLatexRowBreakArtifact(left)) colA.push(left);
    if (right && !isOrphanLatexRowBreakArtifact(right)) colB.push(right);
  }
  if (colA.length === 0 || colB.length === 0) return null;
  const aBlob = colA.join(' ');
  const bBlob = colB.join(' ');
  const headers = inferMatchingHeaders(raw) ?? { left: 'Column I', right: 'Column II' };
  return {
    stem,
    colA,
    colB,
    headerLeft: headers.left,
    headerRight: headers.right,
    colALabelKind:
      detectColALabelKind(aBlob) === 'pq' || /^[P-Z]\./.test(aBlob) || /^[pqrs]\./i.test(aBlob)
        ? 'pq'
        : detectColALabelKind(aBlob),
    colBLabelKind: detectColBLabelKind(bBlob),
  };
}

/** True when a Column A/B body looks like real match rows (not mid-sentence prose / raw LaTeX). */
function looksLikeMatchingColumnBody(text: string): boolean {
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

/**
 * When the model puts Column A/B (or I/II) in the stem but omits columnA/columnB arrays or mis-tags type,
 * recover rows so the paper can still render a table.
 */
export function extractMatchingColumnsFromQuestionText(
  raw: string,
): ExtractedMatchingColumns | null {
  let t = normalizeMatchingListHyphenHeaders((raw || '').replace(/<br\s*\/?>/gi, '\n').trim());
  if (!t) return null;
  t = t.replace(/\\n(?=\s*Column\s+[AB]\b)/gi, '\n');
  t = t.replace(/\\n(?=\s*Column\s+[IVX]+\b)/gi, '\n');
  t = t.replace(/\\n(?=\s*List\s+[IVX]+\b)/gi, '\n');
  // Drop trailing GFM pipe-table duplicate if Column/List bodies already follow.
  t = t.replace(/(?:^|\n)\s*\|[^\n]*List[^\n]*\|[\s\S]*$/i, (m, offset) => {
    // Keep if the whole stem is only a table (no List/Column prose body earlier).
    const before = t.slice(0, typeof offset === 'number' ? offset : t.indexOf(m));
    if (/\b(?:List|Column)\s+[IVXAB12]\b/i.test(before)) return '';
    return m;
  });

  const tryPair = (
    prefix: 'Column' | 'List',
    labelA: string,
    labelB: string,
    headerLeft: string,
    headerRight: string,
  ): ExtractedMatchingColumns | null => {
    const stripLeadingCol = (label: string) =>
      new RegExp(`^[\\s\\r\\n]*${prefix}[-\\s]+${label}\\s*(?:\\([^)]*\\))?\\s*:?\\s*`, 'i');
    // Prefer later headers: stems often say "… in Column I with … in Column II:" before the real lists.
    const idxAs = findAllColumnHeaderIndexes(t, prefix, labelA);
    for (let ai = idxAs.length - 1; ai >= 0; ai--) {
      const idxA = idxAs[ai];
      const afterA = t.slice(idxA).replace(stripLeadingCol(labelA), '');
      const relB = findColumnHeaderIndex(afterA, prefix, labelB);
      if (relB === -1) continue;
      const colAText = afterA.slice(0, relB).trim();
      const afterB = afterA.slice(relB).replace(stripLeadingCol(labelB), '');
      let colBText = afterB.trim();
      // Drop duplicated prose / markdown dump after the first coherent list body.
      colBText = colBText
        .replace(/\r?\n\s*List[- ]+I\b[\s\S]*$/i, '')
        .replace(/\r?\n\s*\|[^\n]*\|[\s\S]*$/m, '')
        .trim();
      const optLine = colBText.search(/\r?\n\s*\([1-9]\d?\)\s+\S/);
      if (optLine !== -1) colBText = colBText.slice(0, optLine).trim();
      colBText = colBText.replace(/\r?\n\s*Choose the correct match[\s\S]*$/i, '').trim();
      // Mid-sentence "Column I … Column II" yields prose — skip and try another header hit.
      if (!looksLikeMatchingColumnBody(colAText) || !looksLikeMatchingColumnBody(colBText)) {
        continue;
      }
      const colALabelKind = detectColALabelKind(colAText);
      const colBLabelKind = detectColBLabelKind(colBText);
      const colA = parseMatchingListItems(colAText, colALabelKind === 'alpha' ? 'alpha' : 'pq');
      const colB = parseMatchingListItems(
        colBText,
        colBLabelKind === 'roman' ? 'roman' : colBLabelKind === 'numeric' ? 'numeric' : 'pq',
      );
      if (colA.length === 0 || colB.length === 0) continue;
      const stem = t
        .slice(0, idxA)
        .replace(/[:\s\u3000]+$/g, '')
        .trim();
      return { stem, colA, colB, headerLeft, headerRight, colALabelKind, colBLabelKind };
    }
    return null;
  };

  // Prefer LaTeX tables first: prose Column I/II often matches the intro sentence before the table.
  return (
    extractMatchingFromLatexTabular(t) ??
    extractMatchingFromMarkdownPipeTable(t) ??
    tryPair('Column', 'A', 'B', 'Column A', 'Column B') ??
    tryPair('Column', 'I', 'II', 'Column I', 'Column II') ??
    tryPair('List', 'I', 'II', 'List I', 'List II') ??
    extractInterleavedListMatching(t) ??
    extractInlineDashMatching(t) ??
    null
  );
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
  if (colA.length === 1 && countMatchingRowLabels(colA[0], 'alpha') > 1) return true;
  if (colB.length === 1 && countMatchingRowLabels(colB[0], 'roman') > 1) return true;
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
