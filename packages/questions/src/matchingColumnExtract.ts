import {
  cleanLatexTableCell,
  detectColALabelKind,
  detectColBLabelKind,
  type ExtractedMatchingColumns,
  findAllColumnHeaderIndexes,
  findColumnHeaderIndex,
  inferMatchingHeaders,
  isLatexTableHeaderRow,
  isOrphanLatexRowBreakArtifact,
  looksLikeMatchingColumnBody,
  normalizeLatexTabularRowBreaks,
  normalizeMatchingListHyphenHeaders,
  parseMatchingListItems,
} from './matchingColumnLabels';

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

/** Inline dash style (CSV imports): `1. Mustard --- (i) Zygomorphic …` */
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
      colA.push((m[1] ?? '').trim());
      colB.push(`(${m[2]}) ${(m[3] ?? '').trim()}`);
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
    const line = (lines[i] ?? '').trim();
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
  const first = rows[0] ?? [];
  const looksHeader =
    /list|column/i.test(first.join(' ')) || first.every((c) => !c || /^(?:list|column)/i.test(c));
  if (looksHeader) {
    const nonEmpty = first.filter(Boolean);
    if (nonEmpty[0]) headerLeft = nonEmpty[0].replace(/\s*\(.*?\)\s*$/, '').trim() || headerLeft;
    if (nonEmpty[1]) headerRight = nonEmpty[1].replace(/\s*\(.*?\)\s*$/, '').trim() || headerRight;
    // 4-col header: List-I | | List-II | |
    if (nonEmpty.length >= 2 && first.length >= 4) {
      headerLeft = (first[0] || nonEmpty[0] || '').trim() || headerLeft;
      headerRight = (first[2] || nonEmpty[1] || '').trim() || headerRight;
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
    const label = (m[1] ?? '').toUpperCase();
    const text = (m[2] || '').trim();
    const cell = text ? `${m[1]} ${text}` : (m[1] ?? '');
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
    const left = parts[0] ?? '';
    const right = parts[1] ?? '';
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
