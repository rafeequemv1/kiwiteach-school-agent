/**
 * KaTeX math mode treats `_` as subscripts. Old placeholders `__MATH_BLOCK_0__` inside `$...$`
 * were parsed as nested subscripts and leaked visibly. Use BMP private-use sentinels instead.
 */
export const KTX_START = '\uFFF9'; // interlinear annotation anchor — not used in exam prose
export const KTX_END = '\uFFF8';
export const KTX_CODE0 = 0xe000;

export function ktxPlaceholder(blockIndex: number): string {
  return `${KTX_START}${String.fromCharCode(KTX_CODE0 + blockIndex)}${KTX_END}`;
}

/** Passed to every KaTeX render here so typo commands still resolve if they slip into math mode. */
export const KATEX_PAPER_MACROS: Record<string, string> = {
  '\\frac': '\\dfrac',
  '\\triangleriangle': '\\Delta',
  '\\Triangleriangle': '\\Delta',
};

/**
 * Gen-AI typo \\triangleriangle (often \\triangleriangleH_{mix}) — normalize to \\Delta everywhere we can.
 * Handles missing/extra backslashes and stray whitespace after \\.
 */
export function normalizeTriangleriangleTypo(s: string): string {
  let t = s;
  t = t.replace(/\\{1,3}\s*triangleriangle/gi, '\\Delta');
  t = t.replace(/(^|[^\\])triangleriangle/gi, '$1\\Delta');
  return t;
}

/** Hold `\ce{…}` while running global \frac/\int/slash preprocessors — those corrupt mhchem. */
const CE_HOLD_START = '\uFFF7';
const CE_HOLD_END = '\uFFF6';
const CE_HOLD_CODE0 = 0xe600;

function ceHoldPlaceholder(i: number): string {
  return `${CE_HOLD_START}${String.fromCharCode(CE_HOLD_CODE0 + i)}${CE_HOLD_END}`;
}

export function protectMhchemSegments(s: string): { t: string; parts: string[] } {
  const parts: string[] = [];
  let i = 0;
  let out = '';
  while (i < s.length) {
    const k = s.indexOf('\\ce', i);
    if (k === -1) {
      out += s.slice(i);
      break;
    }
    out += s.slice(i, k);
    let p = k + 3;
    while (p < s.length && /\s/.test(s[p] ?? '')) p++;
    if (p < s.length && s[p] === '{') {
      const close = endOfBalancedGroup(s, p);
      if (close !== null) {
        parts.push(s.slice(k, close));
        out += ceHoldPlaceholder(parts.length - 1);
        i = close;
        continue;
      }
    }
    out += s.slice(k, k + 3);
    i = k + 3;
  }
  return { t: out, parts };
}

export function restoreMhchemSegments(s: string, parts: string[]): string {
  let t = s;
  for (let idx = 0; idx < parts.length; idx++) {
    t = t.split(ceHoldPlaceholder(idx)).join(parts[idx]);
  }
  return t;
}

/** Hold `\text{…}` / `\mathrm{…}` etc. so slash→\dfrac does not turn units like `\text{A/m}` into `\text{\dfrac{A}{m}}`. */
const TEXTLIKE_HOLD_START = '\uFFF5';
const TEXTLIKE_HOLD_END = '\uFFF4';
const TEXTLIKE_HOLD_CODE0 = 0xe700;
const TEXTLIKE_CMD_NAMES = [
  '\\text',
  '\\mathrm',
  '\\mathbf',
  '\\textbf',
  '\\textit',
  '\\textrm',
  '\\mathsf',
  '\\operatorname',
] as const;

function textLikeHoldPlaceholder(i: number): string {
  return `${TEXTLIKE_HOLD_START}${String.fromCharCode(TEXTLIKE_HOLD_CODE0 + i)}${TEXTLIKE_HOLD_END}`;
}

function findNextTextLikeCommand(s: string, from: number): { index: number; cmd: string } | null {
  let best: { index: number; cmd: string } | null = null;
  for (const cmd of TEXTLIKE_CMD_NAMES) {
    let searchAt = from;
    while (searchAt < s.length) {
      const k = s.indexOf(cmd, searchAt);
      if (k === -1) break;
      const after = k + cmd.length;
      // `\text` must not match the prefix of `\textbf` / `\textit` / …
      if (after < s.length && /[A-Za-z]/.test(s[after] ?? '')) {
        searchAt = k + 1;
        continue;
      }
      if (!best || k < best.index || (k === best.index && cmd.length > best.cmd.length)) {
        best = { index: k, cmd };
      }
      break;
    }
  }
  return best;
}

export function protectTextLikeSegments(s: string): { t: string; parts: string[] } {
  const parts: string[] = [];
  let i = 0;
  let out = '';
  while (i < s.length) {
    const hit = findNextTextLikeCommand(s, i);
    if (!hit) {
      out += s.slice(i);
      break;
    }
    out += s.slice(i, hit.index);
    let p = hit.index + hit.cmd.length;
    while (p < s.length && /\s/.test(s[p] ?? '')) p++;
    if (p < s.length && s[p] === '{') {
      const close = endOfBalancedGroup(s, p);
      if (close !== null) {
        parts.push(s.slice(hit.index, close));
        out += textLikeHoldPlaceholder(parts.length - 1);
        i = close;
        continue;
      }
    }
    out += s.slice(hit.index, hit.index + hit.cmd.length);
    i = hit.index + hit.cmd.length;
  }
  return { t: out, parts };
}

export function restoreTextLikeSegments(s: string, parts: string[]): string {
  let t = s;
  for (let idx = 0; idx < parts.length; idx++) {
    t = t.split(textLikeHoldPlaceholder(idx)).join(parts[idx]);
  }
  return t;
}

export function isInsideSimpleScriptGroup(text: string, offset: number): boolean {
  const prefix = text.slice(0, offset);
  const open = Math.max(prefix.lastIndexOf('^{'), prefix.lastIndexOf('_{'));
  if (open === -1) return false;
  const close = prefix.lastIndexOf('}');
  return close < open;
}

export function isImmediatelyAfterScriptOperator(text: string, offset: number): boolean {
  let i = offset - 1;
  while (i >= 0 && /\s/.test(text[i] ?? '')) i--;
  return text[i] === '^' || text[i] === '_';
}

export function hasUnclosedScriptGroupToken(token: string): boolean {
  return /[\^_]\{[^{}]*$/u.test(token);
}

/** Skip slash→dfrac when operands already contain inline math delimiters (avoids `\dfrac{q}{8$\varepsilon_0$}`). */
export function fractionOperandsContainInlineMath(n: string, d: string): boolean {
  return /(?:^|[^\\])\$/u.test(n) || /(?:^|[^\\])\$/u.test(d);
}

/** SI speed/density units must stay as `m/s`, not stacked `\dfrac{m}{s}` (that wraps whole stems as math). */
export function isPhysicsUnitSlash(n: string, d: string): boolean {
  const left = String(n || '').trim();
  const right = String(d || '')
    .trim()
    .replace(/[²³]/g, (ch) => (ch === '²' ? '^2' : '^3'));
  const unitLeft =
    /^(?:n|μ|u|m|c|d|k|M|G)?(?:m|s|g|N|J|W|V|A|C|K|Pa|Hz|mol|L|rad|eV|T)$|^kg$|^mm$|^cm$|^km$|^mg$|^ms$/;
  const unitRight = /^(?:s(?:\^\{?-?\d+\}?)?|h|hr|min|m(?:\^\{?-?\d+\}?)?|kg|g|K|mol|A|C|rad)$/;
  return unitLeft.test(left) && unitRight.test(right);
}

function findBalancedParenEnd(s: string, openIdx: number): number | null {
  if (openIdx < 0 || openIdx >= s.length || s[openIdx] !== '(') return null;
  let depth = 1;
  for (let k = openIdx + 1; k < s.length; k++) {
    if (s[k] === '(') depth += 1;
    else if (s[k] === ')') {
      depth -= 1;
      if (depth === 0) return k;
    }
  }
  return null;
}

/** `(mu_s + tan(theta))/(1 - mu_s*tan(theta))` — first-`)` regex would unbalance braces. */
export function convertBalancedParenSlashes(s: string): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s[i] === '(') {
      const endN = findBalancedParenEnd(s, i);
      if (endN != null) {
        let p = endN + 1;
        while (p < s.length && /\s/.test(s[p] ?? '')) p += 1;
        if (s[p] === '/') {
          p += 1;
          while (p < s.length && /\s/.test(s[p] ?? '')) p += 1;
          if (s[p] === '(') {
            const endD = findBalancedParenEnd(s, p);
            if (endD != null) {
              const n = s.slice(i + 1, endN);
              const d = s.slice(p + 1, endD);
              if (!fractionOperandsContainInlineMath(n, d)) {
                out += `\\dfrac{${n}}{${d}}`;
                i = endD + 1;
                continue;
              }
            }
          }
        }
      }
    }
    out += s[i];
    i += 1;
  }
  return out;
}

/** `\sqrt(a/(b))` with nested parens — naive `[^)]+` truncates at the first `)`. */
export function convertBalancedSqrtParens(s: string): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const k = s.indexOf('\\sqrt', i);
    if (k === -1) {
      out += s.slice(i);
      break;
    }
    out += s.slice(i, k);
    let p = k + 5;
    while (p < s.length && /\s/.test(s[p] ?? '')) p += 1;
    if (p < s.length && s[p] === '(') {
      const end = findBalancedParenEnd(s, p);
      if (end != null) {
        out += `\\sqrt{${s.slice(p + 1, end)}}`;
        i = end + 1;
        continue;
      }
    }
    out += s.slice(k, k + 5);
    i = k + 5;
  }
  return out;
}

/** Index after the `}` that matches `openIdx` (`openIdx` must point at `{`). */
export function endOfBalancedGroup(str: string, openIdx: number): number | null {
  if (openIdx < 0 || openIdx >= str.length || str[openIdx] !== '{') return null;
  let depth = 1;
  let k = openIdx + 1;
  while (k < str.length && depth > 0) {
    const c = str[k];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    k++;
  }
  return depth === 0 ? k : null;
}
