import katex from 'katex';
import 'katex/dist/katex.min.css';
/** ESM entry — must match `katex` package import (not UMD `dist/contrib/mhchem.js` or \\ce never registers). */
import 'katex/contrib/mhchem';

/**
 * KaTeX math mode treats `_` as subscripts. Old placeholders `__MATH_BLOCK_0__` inside `$...$`
 * were parsed as nested subscripts and leaked visibly. Use BMP private-use sentinels instead.
 */
const KTX_START = '\uFFF9'; // interlinear annotation anchor — not used in exam prose
const KTX_END = '\uFFF8';
const KTX_CODE0 = 0xe000;

function ktxPlaceholder(blockIndex: number): string {
  return `${KTX_START}${String.fromCharCode(KTX_CODE0 + blockIndex)}${KTX_END}`;
}

/** Passed to every KaTeX render here so typo commands still resolve if they slip into math mode. */
const KATEX_PAPER_MACROS: Record<string, string> = {
  '\\frac': '\\dfrac',
  '\\triangleriangle': '\\Delta',
  '\\Triangleriangle': '\\Delta',
};

/**
 * Gen-AI typo \\triangleriangle (often \\triangleriangleH_{mix}) — normalize to \\Delta everywhere we can.
 * Handles missing/extra backslashes and stray whitespace after \\.
 */
function normalizeTriangleriangleTypo(s: string): string {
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

function protectMhchemSegments(s: string): { t: string; parts: string[] } {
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
    while (p < s.length && /\s/.test(s[p])) p++;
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

function restoreMhchemSegments(s: string, parts: string[]): string {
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
      if (after < s.length && /[A-Za-z]/.test(s[after])) {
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

function protectTextLikeSegments(s: string): { t: string; parts: string[] } {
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
    while (p < s.length && /\s/.test(s[p])) p++;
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

function restoreTextLikeSegments(s: string, parts: string[]): string {
  let t = s;
  for (let idx = 0; idx < parts.length; idx++) {
    t = t.split(textLikeHoldPlaceholder(idx)).join(parts[idx]);
  }
  return t;
}

function isInsideSimpleScriptGroup(text: string, offset: number): boolean {
  const prefix = text.slice(0, offset);
  const open = Math.max(prefix.lastIndexOf('^{'), prefix.lastIndexOf('_{'));
  if (open === -1) return false;
  const close = prefix.lastIndexOf('}');
  return close < open;
}

function isImmediatelyAfterScriptOperator(text: string, offset: number): boolean {
  let i = offset - 1;
  while (i >= 0 && /\s/.test(text[i])) i--;
  return text[i] === '^' || text[i] === '_';
}

function hasUnclosedScriptGroupToken(token: string): boolean {
  return /[\^_]\{[^{}]*$/u.test(token);
}

/** Skip slash→dfrac when operands already contain inline math delimiters (avoids `\dfrac{q}{8$\varepsilon_0$}`). */
function fractionOperandsContainInlineMath(n: string, d: string): boolean {
  return /(?:^|[^\\])\$/u.test(n) || /(?:^|[^\\])\$/u.test(d);
}

/** SI speed/density units must stay as `m/s`, not stacked `\dfrac{m}{s}` (that wraps whole stems as math). */
function isPhysicsUnitSlash(n: string, d: string): boolean {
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
function convertBalancedParenSlashes(s: string): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s[i] === '(') {
      const endN = findBalancedParenEnd(s, i);
      if (endN != null) {
        let p = endN + 1;
        while (p < s.length && /\s/.test(s[p])) p += 1;
        if (s[p] === '/') {
          p += 1;
          while (p < s.length && /\s/.test(s[p])) p += 1;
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
function convertBalancedSqrtParens(s: string): string {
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
    while (p < s.length && /\s/.test(s[p])) p += 1;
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
function endOfBalancedGroup(str: string, openIdx: number): number | null {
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

/** KaTeX renders \\sqrt as literal text inside \\text{…} / \\mathrm{…}. Unwrap when the body is only one math command. */
const TEXT_WRAPPER_PREFIXES = ['\\text{', '\\mathrm{', '\\textbf{', '\\textit{'] as const;
const UNWRAP_INNER_MATH_PREFIXES = [
  '\\sqrt',
  '\\dfrac',
  '\\frac',
  '\\sum',
  '\\int',
  '\\prod',
] as const;

/** `\text{\le}` etc. — math operators wrongly wrapped in text mode (saved tests / bad generation). */
function unwrapTextWrappedSymbolCommands(str: string): string {
  let s = str;
  const pairs: [RegExp, string][] = [
    [/\\text\{\\le\}/g, '\\le'],
    [/\\text\{\\ge\}/g, '\\ge'],
    [/\\text\{\\ne\}/g, '\\ne'],
    [/\\text\{\\leq\}/g, '\\leq'],
    [/\\text\{\\geq\}/g, '\\geq'],
    [/\\text\{\\times\}/g, '\\times'],
    [/\\text\{\\cdot\}/g, '\\cdot'],
    [/\\text\{\\pm\}/g, '\\pm'],
    [/\\text\{\\mp\}/g, '\\mp'],
    [/\\text\{\\approx\}/g, '\\approx'],
    [/\\text\{\s*\\propto\s*\}/g, '\\propto'],
    [/\\text\{\\equiv\}/g, '\\equiv'],
    [/\\text\{\\mu\}/g, '\\mu'],
    [/\\text\{\\pi\}/g, '\\pi'],
    [/\\mathrm\{\\le\}/g, '\\le'],
    [/\\mathrm\{\\ge\}/g, '\\ge'],
    [/\\mathrm\{\s*\\propto\s*\}/g, '\\propto'],
    [/\\mathrm\{\\mu\}/g, '\\mu'],
    [/\\mathrm\{\\pi\}/g, '\\pi'],
  ];
  for (const [re, rep] of pairs) {
    s = s.replace(re, rep);
  }
  return s;
}

function unwrapTextWrappedMathCommands(str: string): string {
  let result = str;
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (const prefix of TEXT_WRAPPER_PREFIXES) {
      let i = 0;
      while (i < result.length) {
        const j = result.indexOf(prefix, i);
        if (j === -1) break;
        const openIdx = j + prefix.length - 1;
        if (openIdx >= result.length || result[openIdx] !== '{') {
          i = j + 1;
          continue;
        }
        const closeK = endOfBalancedGroup(result, openIdx);
        if (closeK === null) {
          i = j + 1;
          continue;
        }
        const inner = result.slice(openIdx + 1, closeK - 1);
        const lead = inner.match(/^\s*/)?.[0].length ?? 0;
        const innerAfterLead = inner.slice(lead);
        const disp = innerAfterLead.match(/^\\displaystyle\s*/i);
        const displaySkip = disp ? disp[0].length : 0;
        const rest = innerAfterLead.slice(displaySkip);
        if (!rest) {
          i = closeK;
          continue;
        }
        const contentStart = openIdx + 1 + lead + displaySkip;

        for (const mc of UNWRAP_INNER_MATH_PREFIXES) {
          if (!rest.startsWith(mc)) continue;
          let p = contentStart + mc.length;
          while (p < result.length && /\s/.test(result[p])) p++;
          if (p >= result.length || result[p] !== '{') continue;
          const endCmd = endOfBalancedGroup(result, p);
          if (endCmd === null || endCmd > closeK) continue;
          let spanEnd = endCmd;
          if (mc === '\\dfrac' || mc === '\\frac') {
            let p2 = spanEnd;
            while (p2 < result.length && /\s/.test(result[p2])) p2++;
            if (p2 < closeK && result[p2] === '{') {
              const end2 = endOfBalancedGroup(result, p2);
              if (end2 !== null && end2 <= closeK) spanEnd = end2;
            }
          }
          if (mc === '\\sqrt') {
            const tailRaw = result.slice(endCmd, closeK - 1);
            const tailTrim = tailRaw.trim();
            const okTail =
              tailTrim === '' ||
              (/^[\s_a-zA-Z0-9^+\-\\.]+$/.test(tailTrim) && !/[{}]/.test(tailTrim));
            if (!okTail) continue;
            const extracted = result.slice(contentStart, closeK - 1).replace(/\s+$/u, '');
            result = result.slice(0, j) + extracted + result.slice(closeK);
            changed = true;
            break outer;
          }
          const tail = result.slice(spanEnd, closeK - 1).trim();
          if (tail !== '') continue;
          const extracted = result.slice(contentStart, spanEnd);
          result = result.slice(0, j) + extracted + result.slice(closeK);
          changed = true;
          break outer;
        }
        i = closeK;
      }
    }
  }
  return result;
}

/** Ligand blob inside \\mathrm{…} → mhchem-friendly tokens (NH_3 → NH3, etc.). */
function ligandBlobToCe(blob: string): string {
  return blob
    .replace(
      /\(([A-Za-z0-9+]+(?:_[A-Za-z0-9]+)*)\)(?:_(\d+))?/g,
      (_, lig: string, count?: string) => {
        const clean = lig.replace(/_(\d+)/g, '$1');
        return count ? `(${clean})${count}` : `(${clean})`;
      },
    )
    .replace(/\(en\)(?:_(\d+))?/gi, (_, count?: string) => (count ? `(en)${count}` : '(en)'))
    .replace(/([A-Za-z])_(\d+)/g, '$1$2')
    .replace(/\\cdot\s*/g, '.')
    .replace(/_\{([^}]+)\}/g, '$1')
    .replace(/_/g, '');
}

/**
 * Coordination / ionic formulas often stored as one \\mathrm{…} blob — subscripts and charges
 * do not render in KaTeX text mode. Normalize to \\ce{…} before the math pass.
 */
function normalizeCoordinationAndChemistryLatex(s: string): string {
  let t = s;

  t = t.replace(
    /\\mathrm\{([A-Za-z]+)\^(\{[^}]+\}|[+-]?\d*)\}/g,
    (_m, base: string, sup: string) => `\\mathrm{${base}}^{${sup.replace(/^\{|\}$/g, '')}}`,
  );

  t = t.replace(
    /\$\[\\mathrm\{([^}]+)\}\](\^\{[^}]+\}|\^[+-]?\d*[+-]?)?\$/g,
    (_m, inner: string, charge?: string) => {
      const ceCharge = charge
        ? charge.replace(/^\^(\{|\{)?|\}?$/g, '').replace(/^\{|\}$/g, '')
        : '';
      return `$\\ce{[${ligandBlobToCe(inner)}]${ceCharge}}$`;
    },
  );

  t = t.replace(
    /\$\[\\mathrm\{([A-Za-z]{1,2})([^}]*)\}\](\\mathrm\{([^}]+)\})?\$/g,
    (_m, metal: string, inner: string, _g2: string | undefined, counter?: string) => {
      const ce = `[${metal}${ligandBlobToCe(inner)}]${counter ? ligandBlobToCe(counter) : ''}`;
      return `$\\ce{${ce}}$`;
    },
  );

  t = t.replace(
    /\$\[\\mathrm\{([A-Za-z]{1,2})([^}]*)\}\]\((\\mathrm\{([^}]+)\})\)_(\d+)\$/g,
    (_m, metal: string, inner: string, _g: string, counter: string, n: string) => {
      const ce = `[${metal}${ligandBlobToCe(inner)}]${ligandBlobToCe(counter)}${n}`;
      return `$\\ce{${ce}}$`;
    },
  );

  t = t.replace(
    /\$\\mathrm\{([A-Za-z])_(\d+)\[([A-Za-z]+)\(([^)]+)\)_(\d+)\]\}\$/g,
    (_m, cat: string, catN: string, metal: string, lig: string, ligN: string) => {
      return `$\\ce{${cat}${catN}[${metal}(${ligandBlobToCe(lig)})${ligN}]}$`;
    },
  );

  t = t.replace(/\$\\mathrm\{([A-Za-z][A-Za-z0-9]*\\cdot\s*[^$=]+)\}\$/g, (match, body: string) => {
    if (/\\(?!cdot\b)[a-zA-Z]+/.test(body)) return match;
    return `$\\ce{${ligandBlobToCe(body)}}$`;
  });

  t = t.replace(
    /\$\\mathrm\{([A-Za-z]_\d+[A-Za-z]_\d+(\^\{[^}]+\})?)\}\$/g,
    (match, body: string) => {
      if (!body.includes('^')) return match;
      return `$\\ce{${ligandBlobToCe(body)}}$`;
    },
  );

  // Coordination formula blob only — must not span `\quad \Delta_r H = …` after the closing brace
  // (that used to strip the `_` from `\Delta_r` and produce `\Deltar`).
  t = t.replace(/\$\\mathrm\{([A-Za-z]{1,2}\([^)]+\)[^$\\={}]*)\}\$/g, (match, body: string) => {
    if (!body.includes('(') || !/_/.test(body)) return match;
    return `$\\ce{${ligandBlobToCe(body)}}$`;
  });

  return t;
}

/**
 * Preprocess exam LaTeX before KaTeX HTML rendering.
 * Shields `\text{…}` / `\mathrm{…}` (etc.) so slash→`\dfrac` does not corrupt units like `\text{A/m}`.
 * Exported for regression checks against paper payloads.
 */
export function preprocessLatex(text: string): string {
  if (!text) return text;

  let processedText = text;

  // Bank/export stems often embed HTML breaks; convert before escape so they become real <br /> later.
  processedText = processedText.replace(/<br\s*\/?>/gi, '\n');

  // Strip legacy leaked placeholders from older renderer bugs (no HTML to restore).
  processedText = processedText.replace(/__MATH_BLOCK_\d+__/g, '');

  processedText = normalizeTriangleriangleTypo(processedText);
  // Model typo: "triangleriangle" (ΔH_mix / ΔV_mix) — map to Δ. No \b: stems use \triangleriangleH_{mix}.
  processedText = processedText.replace(/\\triangleriangle/gi, '\\Delta');
  // Duplicate token / bad export: "\triangletriangle" (meant Δ, e.g. ΔK) — not valid KaTeX.
  processedText = processedText.replace(/\\triangletriangle(?=[A-Za-z])/gi, '\\Delta ');
  processedText = processedText.replace(/\\triangletriangle/gi, '\\Delta');

  // `\int` (and similar) inside `\text{\displaystyle ...}` renders as raw text in KaTeX.
  processedText = processedText.replace(/\\text\{\s*\\displaystyle\s*\\int\s*\}/gi, '\\int');
  processedText = processedText.replace(/\\mathrm\{\s*\\displaystyle\s*\\int\s*\}/gi, '\\int');

  // LLM / DB line wraps mid-fraction: \dfrac{F}\n{m_1+...}  →  \dfrac{F}{m_1+...
  processedText = processedText.replace(
    /\\(?:dfrac|frac)\{([^{}]+)\}\s*\r?\n\s*\{/g,
    '\\dfrac{$1}{',
  );

  // Model placeholder glyphs (empty numeric slots) — avoid KaTeX / font tofu in explanations.
  processedText = processedText
    .replace(/\u25A1/g, '?')
    .replace(/\uFFFD/g, '?')
    .replace(/\u25AF/g, '?');

  // JSON double-escape artifact: \_ \{name\} → _{name} (closing may be \} or }).
  processedText = processedText.replace(/\\_\{([^}\\]{1,64})\\}/g, '_{$1}');
  processedText = processedText.replace(/\\_\{([^}\\]{1,64})\}/g, '_{$1}');

  // Greek glued to unit letters (\pi\b fails on \pim). Keep list short to limit false positives.
  processedText = processedText.replace(/\\picm\b/gi, '\\pi\\,\\mathrm{cm}');
  processedText = processedText.replace(/\\pim\b/gi, '\\pi\\,\\mathrm{m}');
  processedText = processedText.replace(/\\pis\b/gi, '\\pi\\,\\mathrm{s}');
  processedText = processedText.replace(/\\muM\b/g, '\\mu\\,\\mathrm{M}');
  processedText = processedText.replace(/\\mum\b/gi, '\\mu\\,\\mathrm{m}');

  // Normalize over-escaped LaTeX from NotebookLM / CSV / JSON imports.
  // Delimiters: \\( → \( ; commands: \\\\frac → \frac (repeat for deep escapes).
  for (let i = 0; i < 4; i++) {
    const next = processedText
      .replace(/\\\\\(/g, '\\(')
      .replace(/\\\\\)/g, '\\)')
      .replace(/\\\\\[/g, '\\[')
      .replace(/\\\\\]/g, '\\]');
    if (next === processedText) break;
    processedText = next;
  }
  // LaTeX `\\` (often stored doubled as `\\\\`) used as a prose line break between statements:
  // "…with time.\\\\**Statement II:** …". Convert outside math only — inside `$$…$$` / arrays `\\` is a row break.
  // Bank OCR often stores `\\\n` (backslash-break + real newline). Consume the trailing newline so
  // matching lists like `A = …\\\nB = …` become one break, not a blank line (`<br /><br />`).
  processedText = transformOutsideMath(processedText, (prose) =>
    prose.replace(
      /(?<!\\)(?:\\\\)+(?=\s|\*|$|[A-Z](?!(?:elta|amma|heta|ambda|i\b|igma|psilon|hi\b|si\b|mega|ightarrow|eftarrow|eftrightarrow|ongrightarrow|ongleftarrow|ig\b|igg\b|arge\b|uge\b|ce\b|rm\b|ext)))(?:[ \t]*\r?\n)?/gm,
      '\n',
    ),
  );
  for (let i = 0; i < 4; i++) {
    const next = processedText.replace(/\\\\([a-zA-Z]+)/g, '\\$1');
    if (next === processedText) break;
    processedText = next;
  }
  // `\DeltaH` / `\Deltar` (lost space or underscore) are not commands; keep Δ renderable.
  processedText = processedText.replace(/\\Delta(?=[a-zA-Z])/g, '\\Delta ');
  processedText = normalizeCoordinationAndChemistryLatex(processedText);
  // Re-apply after unescape in case JSON had "\\triangleriangle…".
  processedText = processedText.replace(/\\triangleriangle/gi, '\\Delta');
  processedText = normalizeTriangleriangleTypo(processedText);

  // \text{\le}, \text{\mu}, … then \text{\sqrt{…}} with optional _s g R tail — unwrap for KaTeX.
  processedText = unwrapTextWrappedSymbolCommands(processedText);
  processedText = unwrapTextWrappedMathCommands(processedText);
  processedText = unwrapTextWrappedSymbolCommands(processedText);

  // JSON.parse treats `\t` as a tab. That mangles LaTeX that starts with `t` after a backslash:
  // "\triangle" → TAB + "riangle", "\times" → TAB + "imes", "\text{" → TAB + "ext{", etc.
  // Restore before KaTeX / regex math pass (order: more specific patterns first).
  processedText = processedText.replace(/\t(?=riangleq\b)/gi, '\\triangleq');
  processedText = processedText.replace(/\t(?=riangle\$[HVSGUhvsgu])/gi, '\\Delta');
  processedText = processedText.replace(/\t(?=riangle\b)/gi, '\\triangle');
  processedText = processedText.replace(/\t(?=imes\b)/g, '\\times');
  processedText = processedText.replace(/\t(?=heta\b)/gi, '\\theta');
  processedText = processedText.replace(/\t(?=herefore\b)/g, '\\therefore');
  processedText = processedText.replace(/\t(?=ext\{)/g, '\\text');

  // JSON.parse: `\r` is carriage return — `\rightarrow`, `\right`, `\rightharpoonup`, etc. lose the backslash-r.
  processedText = processedText.replace(/\r(?=ight)/gi, '\\r');

  // JSON.parse: `\t` is tab — bare `\to` (short arrow) becomes TAB + "o".
  processedText = processedText.replace(/\t(?=o\b)/g, '\\to');

  // Model/CSV often emits literal backslash-n for line breaks.
  // Do NOT convert LaTeX commands that start with \n + lowercase letter (\nu, \neq, \nabla, \notin, …).
  processedText = processedText.replace(/\\r\\n/g, '\n');
  processedText = processedText.replace(/\\r(?![a-z])/g, '\n');
  processedText = processedText.replace(/\\n\\n/g, '\n\n');
  processedText = processedText.replace(/\\n(?![a-z])/g, '\n');
  // `\nwhere`, `\nthe`, … — backslash-n glued to a prose word that is not a real n-command.
  processedText = processedText.replace(
    /\\n(?=[a-z])(?!(?:u|e|eq|abla|otin|ot|mid|ewline|olimits|onumber|ormalsize|ewcommand|geq|leq|gtr|less|subseteq|supseteq|sim|cong|prec|succ|parallel|exists|i|ni|vdash|Vdash|rightarrow|leftarrow|Rightarrow|Leftarrow|approx|equiv|atural|ewpage|oindent)(?![a-zA-Z]))/g,
    '\n',
  );
  // `\par` paragraph breaks and `\Statement II:` (backslash used as a separator) in stems.
  processedText = processedText.replace(/\\par\b/g, '\n');
  processedText = processedText.replace(
    /\\(?=(?:Statement|Reason|Assertion|Column|List)\b)/g,
    '\n',
  );
  // A backslash directly before markdown bold (`\**Statement II:**`) is a separator, never LaTeX.
  processedText = processedText.replace(/\\+(?=\*\*)/g, '\n');
  // Control characters from broken imports break KaTeX ("Unexpected character") — drop them.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: matching control characters is the point of this check
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(processedText)) {
    // biome-ignore lint/suspicious/noControlCharactersInRegex: strips control characters (keeps tab, LF, CR)
    processedText = processedText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
    // Inline math that held only a control char is now `$ $` — drop it so it cannot pair with the next `$`.
    processedText = processedText.replace(/(?<!\$)\$\s+\$(?!\$)/g, ' ');
  }

  // 1. PROTECTION PHASE: Handle common \ce arrows and AI artifacts manually

  // Replace \ce{->} and variations with standard LaTeX Math arrows
  processedText = processedText.replace(/\\ce\s*\{\s*->\s*\}/gi, ' $\\rightarrow$ ');
  processedText = processedText.replace(/\\ce\s*\{\s*<-\s*\}/gi, ' $\\leftarrow$ ');
  processedText = processedText.replace(/\\ce\s*\{\s*<->\s*\}/gi, ' $\\leftrightarrow$ ');
  processedText = processedText.replace(/\\ce\s*\{\s*<=>\s*\}/gi, ' $\\rightleftharpoons$ ');
  processedText = processedText.replace(/\\ce\s*\{\s*=>\s*\}/gi, ' $\\Rightarrow$ ');

  // Handle "Lazy" \ce usage (e.g., \ce -> without braces)
  processedText = processedText.replace(/\\ce\s*->/gi, ' $\\rightarrow$ ');

  // Shield mhchem + text/mathrm bodies from global \dfrac, \displaystyle\int, and slash→\dfrac rules below.
  const mhchemShield = protectMhchemSegments(processedText);
  processedText = mhchemShield.t;
  const mhchemParts = mhchemShield.parts;
  const textLikeShield = protectTextLikeSegments(processedText);
  processedText = textLikeShield.t;
  const textLikeParts = textLikeShield.parts;

  // Convert bare text arrows to LaTeX
  processedText = processedText.replace(
    /([a-zA-Z0-9)])\s*(->|=>|-->|==>)\s*([a-zA-Z0-9(])/g,
    '$1 $\\rightarrow$ $3',
  );

  // --- SQUARE ROOT FIXES ---
  // Fix specific artifact where root renders as Coproduct (∐) or Amalg
  processedText = processedText.replace(/∐/g, '\\sqrt');
  processedText = processedText.replace(/\\coprod/g, '\\sqrt');

  // Convert "sqrt(...)" or "sqrt{...}" without backslash to "\sqrt{...}"
  // Matches "sqrt" preceded by start-of-line or non-backslash character
  processedText = processedText.replace(/([^\\]|^)\bsqrt\s*(?=[({[])/g, '$1\\sqrt');

  // Handle "Lazy" roots using parentheses: \sqrt(x) -> \sqrt{x} (balanced for nested parens)
  processedText = convertBalancedSqrtParens(processedText);

  // Handle Unicode Square Root: √x or √(x) -> \sqrt{x}
  processedText = processedText.replace(/√\s*\(([^)]+)\)/gi, '\\sqrt{$1}');
  processedText = processedText.replace(/√\s*([a-zA-Z0-9]+)/gi, '\\sqrt{$1}');

  // --- FONT SIZE & SPACING STANDARDIZATION ---
  // Replace \frac with \dfrac to force full-size fractions
  processedText = processedText.replace(/\\frac/g, '\\dfrac');

  // Ensure integrals and sums are display style for clarity
  processedText = processedText.replace(/\\int/g, '\\displaystyle\\int');
  processedText = processedText.replace(/\\sum/g, '\\displaystyle\\sum');

  // --- ISOTOPE / PRE-SCRIPT HANDLING ---
  // Matches _{1}^{2}H or ^{2}_{1}H patterns often used in physics/chemistry questions
  processedText = processedText.replace(
    /_\{([^{}]+)\}\^\{([^{}]+)\}([A-Za-z]+)/g,
    // biome-ignore lint/suspicious/noTemplateCurlyInString: a String.replace pattern producing `${}_{…}` LaTeX, not a template
    '${}_{$1}^{$2}\\mathrm{$3}$',
  );
  processedText = processedText.replace(
    /\^\{([^{}]+)\}_\{([^{}]+)\}([A-Za-z]+)/g,
    // biome-ignore lint/suspicious/noTemplateCurlyInString: a String.replace pattern producing `${}_{…}` LaTeX, not a template
    '${}_{$2}^{$1}\\mathrm{$3}$',
  );

  // --- FRACTION PARSING (Convert slash / to \dfrac) ---
  // Only convert if operands are distinct math tokens.

  // 1. Parentheses groups: (a+b)/(c+d) -> \dfrac{a+b}{c+d} (balanced, so tan(theta) stays intact)
  processedText = convertBalancedParenSlashes(processedText);

  // 2. Mixed: (group)/var or var/(group) where var is math-like
  processedText = processedText.replace(
    /\(([^)]+)\)\s*\/\s*([a-zA-Z0-9.]+(?:\^\{?[a-zA-Z0-9+-]+\}?)?)/g,
    (match, n, d) => {
      if (fractionOperandsContainInlineMath(n, d)) return match;
      return `\\dfrac{${n}}{${d}}`;
    },
  );
  processedText = processedText.replace(
    /([a-zA-Z0-9.]+(?:\^\{?[a-zA-Z0-9+-]+\}?)?)\s*\/\s*\(([^)]+)\)/g,
    (match, n, d, offset) => {
      if (
        fractionOperandsContainInlineMath(n, d) ||
        isInsideSimpleScriptGroup(processedText, offset) ||
        isImmediatelyAfterScriptOperator(processedText, offset)
      ) {
        return match;
      }
      return `\\dfrac{${n}}{${d}}`;
    },
  );

  // 3. Mixed with Sqrt or Greek
  // Handle things like \sqrt{3}/2 or \pi/4
  processedText = processedText.replace(
    /(\\sqrt\{[^}]+\}|\\pi|\\omega|\\theta|\\alpha|\\beta)\s*\/\s*(\d+|[a-zA-Z])/g,
    '\\dfrac{$1}{$2}',
  );
  processedText = processedText.replace(
    /(\d+|[a-zA-Z])\s*\/\s*(\\sqrt\{[^}]+\}|\\pi|\\omega|\\theta|\\alpha|\\beta)/g,
    '\\dfrac{$1}{$2}',
  );

  // 4. Variables, Numbers, Units
  // STRICTER REGEX:
  // Numerator/Denominator must be: digits OR single letter OR letter with exponent.
  // Excludes words > 1 char unless they are known units like 'cm', 'mm'.
  // Using negative lookahead/behind to skip URL protocols.

  const mathToken = `(?:\\d+(?:\\.\\d+)?|[a-zA-Z](?:\\^\\{?[a-zA-Z0-9\\+\\-]+\\}?)?)`;
  // Pattern: token / token
  // We use a custom replacer to check if it's a word like "True/False"
  processedText = processedText.replace(
    new RegExp(`(?<!http:|https:)(?<!\\w)(${mathToken})\\s*\\/\\s*(${mathToken})(?!\\w)`, 'g'),
    (match, n, d, offset) => {
      if (
        fractionOperandsContainInlineMath(n, d) ||
        hasUnclosedScriptGroupToken(n) ||
        isInsideSimpleScriptGroup(processedText, offset) ||
        isImmediatelyAfterScriptOperator(processedText, offset) ||
        isPhysicsUnitSlash(n, d)
      ) {
        return match;
      }
      // Safety check: if numerator or denominator are simple words > 2 chars and no digits, ignore
      // e.g. "True/False", "High/Low", and SI compounds like mm/s
      const isWord = (s: string) => /^[a-zA-Z]{2,}$/.test(s);
      if (isWord(n) && isWord(d)) {
        return match;
      }
      return `\\dfrac{${n}}{${d}}`;
    },
  );

  processedText = restoreTextLikeSegments(processedText, textLikeParts);
  processedText = restoreMhchemSegments(processedText, mhchemParts);
  // If any prior corruption left `\text{\dfrac{A}{m}}`, unwrap so KaTeX can render.
  processedText = unwrapTextWrappedMathCommands(processedText);

  // Empty \text{} breaks KaTeX; do NOT substitute \alpha globally (reaction schemes use empty \text{} as spacers → spurious α).
  // Thin space in text mode keeps layout stable; real α must be written as \alpha in source.
  processedText = processedText.replace(/\\text\{\s*\}/g, '\\text{\\,}');

  processedText = transformDelimitedMathBodies(processedText, restoreMissingLatexBackslashes);

  return processedText;
}

/**
 * Bank/LLM math often drops the leading backslash: `$mathrm{A} rightarrow mathrm{B}$`.
 * Restore known commands inside already-delimited math (not English prose).
 */
const BARE_LATEX_BRACE_CMDS = [
  'operatorname',
  'mathrm',
  'mathbf',
  'mathit',
  'mathsf',
  'textrm',
  'textbf',
  'textit',
  'text',
  'dfrac',
  'tfrac',
  'frac',
  'sqrt',
  'binom',
  'underline',
  'overline',
  'boldsymbol',
  'vec',
  'hat',
  'bar',
] as const;

const BARE_LATEX_SYMBOL_CMDS = [
  'leftrightarrow',
  'Leftrightarrow',
  'rightarrow',
  'leftarrow',
  'Rightarrow',
  'Leftarrow',
  'rightleftharpoons',
  'varepsilon',
  'vartheta',
  'emptyset',
  'partial',
  'infty',
  'times',
  'cdot',
  'propto',
  'approx',
  'neq',
  'leq',
  'geq',
  'circ',
  'degree',
  'cdots',
  'ldots',
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'theta',
  'omega',
  'sigma',
  'lambda',
  'phi',
  'psi',
  'mu',
  'nu',
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  // NOT `pm` / `mp` / `pi` — they are real units/words (148 pm, pi bond) far more often than lost `\pm`.
] as const;

/** Text-mode bodies (`\text{ pm}`, `\mathrm{min}`) must keep their words; only math outside them is repaired. */
const TEXT_MODE_BODY_RE =
  /\\(?:text|textrm|textbf|textit|mathrm|mathbf|mathit|mathsf|operatorname)\s*\{[^{}]*\}/g;

function restoreMissingLatexBackslashes(math: string): string {
  let s = String(math || '');
  if (!s) return s;
  s = s.replace(/(\d)\\(\^)/g, '$1^');
  for (const cmd of BARE_LATEX_BRACE_CMDS) {
    s = s.replace(new RegExp(`(?<![\\\\A-Za-z])${cmd}\\s*\\{`, 'g'), `\\${cmd}{`);
  }
  // Repair bare symbol words only outside text-mode bodies.
  const textBodies = s.match(TEXT_MODE_BODY_RE) || [];
  s = s
    .split(TEXT_MODE_BODY_RE)
    .map((seg, i) => {
      let out = seg;
      for (const cmd of BARE_LATEX_SYMBOL_CMDS) {
        out = out.replace(new RegExp(`(?<![\\\\A-Za-z])${cmd}\\b`, 'g'), `\\${cmd}`);
      }
      return i < textBodies.length ? out + textBodies[i] : out;
    })
    .join('');
  // Superscripts inside \mathrm{min^{-1}} do not render; hoist them.
  s = s.replace(
    /\\(mathrm|mathbf|text|textrm|textbf)\{([^{}]*?)\^\{([^{}]+)\}\}/g,
    '\\$1{$2}^{$3}',
  );
  s = s.replace(
    /\\(mathrm|mathbf|text|textrm|textbf)\{([^{}]*?)\^([A-Za-z0-9+-]+)\}/g,
    '\\$1{$2}^{$3}',
  );
  return s;
}

/**
 * Prose cell inside a table environment → `\text{…}` with embedded `$…$` runs kept as math.
 * KaTeX array cells are math mode; `$` inside them and bare words both fail/italicise.
 */
function tabularCellToKatex(cell: string): string {
  const c = cell.trim();
  if (!c) return '';
  if (/^\\(?:hline|cline|toprule|midrule|bottomrule)/.test(c)) return c;
  const hasDollar = /\$/.test(c);
  const looksProse =
    /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(c.replace(/\$[^$]*\$/g, '')) ||
    /^\(?[A-DI-Vivx1-9]+[.)]\s/.test(c);
  if (!hasDollar && !looksProse) return c;
  if (!hasDollar && /^\\(?:text|textbf|mathrm)\{/.test(c)) return c;
  const escapeText = (s: string) => s.replace(/([{}#%&])/g, '\\$1');
  return c
    .split(/(\$[^$]*\$)/g)
    .map((part) => {
      if (!part) return '';
      if (/^\$[^$]*\$$/.test(part)) return part.slice(1, -1);
      return `\\text{${escapeText(part)}}`;
    })
    .join('');
}

/** Bare LaTeX environment in a stem → KaTeX-renderable display math. */
function latexEnvironmentToKatex(env: string): string {
  const m = env.match(/^\\begin\{(tabular|array)\}(\[[^\]]*\])?\{([^}]*)\}([\s\S]*)\\end\{\1\}$/);
  if (!m) {
    return env
      .replace(/\\begin\{align\*?\}/, '\\begin{aligned}')
      .replace(/\\end\{align\*?\}/, '\\end{aligned}');
  }
  const spec = m[3] || 'l';
  const body = m[4] || '';
  const rows = body.replace(/\\\\n(?=\s*(?:\(|\\|$))/g, '\\\\\n').split(/\\\\/g);
  const outRows = rows.map((row) => {
    const trimmed = row.trim();
    if (!trimmed) return '';
    const rulePrefix = trimmed.match(/^((?:\\(?:hline|toprule|midrule|bottomrule)\s*)+)/);
    const rules = rulePrefix ? rulePrefix[1] : '';
    const rest = trimmed.slice(rules.length);
    if (!rest.trim()) return rules.trim();
    const cells = rest.split('&').map(tabularCellToKatex);
    return `${rules}${cells.join(' & ')}`;
  });
  return `\\begin{array}{${spec}}${outRows.filter((r) => r !== '').join(' \\\\ ')}\\end{array}`;
}

/** Apply `transform` only to prose segments (outside `$…$`, `$$…$$`, `\(…\)`, `\[…\]`, `\begin{…}…\end{…}`). */
function transformOutsideMath(text: string, transform: (prose: string) => string): string {
  const src = String(text || '');
  const mathRe =
    /\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\\begin\{([a-zA-Z*]+)\}[\s\S]*?\\end\{\1\}|(?<!\\)\$[^$\n]+?\$/g;
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  for (m = mathRe.exec(src); m !== null; m = mathRe.exec(src)) {
    out += transform(src.slice(last, m.index));
    out += m[0];
    last = m.index + m[0].length;
  }
  out += transform(src.slice(last));
  return out;
}

function transformDelimitedMathBodies(text: string, transform: (body: string) => string): string {
  let out = '';
  let i = 0;
  const src = String(text || '');
  while (i < src.length) {
    const prev = i > 0 ? src[i - 1] : '';
    if (src.startsWith('$$', i)) {
      const end = src.indexOf('$$', i + 2);
      if (end !== -1) {
        out += `$$${transform(src.slice(i + 2, end))}$$`;
        i = end + 2;
        continue;
      }
    }
    if (src.startsWith('\\[', i)) {
      const end = src.indexOf('\\]', i + 2);
      if (end !== -1) {
        out += `\\[${transform(src.slice(i + 2, end))}\\]`;
        i = end + 2;
        continue;
      }
    }
    if (src.startsWith('\\(', i)) {
      const end = src.indexOf('\\)', i + 2);
      if (end !== -1) {
        out += `\\(${transform(src.slice(i + 2, end))}\\)`;
        i = end + 2;
        continue;
      }
    }
    if (src[i] === '$' && prev !== '\\') {
      const end = src.indexOf('$', i + 1);
      if (end !== -1) {
        out += `$${transform(src.slice(i + 1, end))}$`;
        i = end + 1;
        continue;
      }
    }
    out += src[i];
    i += 1;
  }
  return out;
}

/**
 * Options like `v_c \propto \sqrt{\dfrac{GM}{R}}` or `1.2 \times 10^{-2}\text{ mol L}^{-1}`
 * are stored without $…$. Wrap the whole snippet so KaTeX treats it as one formula.
 */
function looksLikeEnglishProseSentence(t: string): boolean {
  if (
    /\b(the|which|using|find|correct|depends|decreases|following|assertion|statement|what|where|when|along|particle|match|given|consider|regarding|how|many|block|projectile)\b/i.test(
      t,
    )
  ) {
    return true;
  }
  if (t.split(/\s+/).filter(Boolean).length >= 8) return true;
  const words = t.match(/\b[A-Za-z]{4,}\b/g) || [];
  const latexish =
    /^(times|dfrac|frac|sqrt|cdot|mathrm|mathbf|textbf|textit|text|propto|rightarrow|leftarrow|infty|alpha|beta|gamma|delta|theta|omega|lambda|sigma|varepsilon|partial|displaystyle|left|right)$/i;
  return words.filter((w) => !latexish.test(w)).length >= 3;
}

function wrapBareLatexSnippet(text: string): string {
  const t = String(text || '').trim();
  if (!t || t.length > 320) return text;
  if (/\$|\\\(|\\\[/.test(t)) return text;
  if (looksLikeEnglishProseSentence(t)) return text;
  const hasCmd =
    /\\(?:times|text|mathrm|mathbf|dfrac|frac|cdot|propto|rightarrow)\b/.test(t) ||
    /\bmathrm\s*\{/.test(t) ||
    /\btimes\s+10\s*\^/.test(t);
  if (!hasCmd) return text;
  return `$${restoreMissingLatexBackslashes(t)}$`;
}

/**
 * Robust LaTeX and Math Parser for Academic Content.
 * Handles standard delimiters ($, $$, \[, \() and "Lazy LaTeX"
 * where common commands like \sqrt, \frac, and exponents are not wrapped.
 */
export const parsePseudoLatexAndMath = (text: string): string => {
  if (!text) return text;

  let processedText = wrapBareLatexSnippet(preprocessLatex(text));

  // 2. COMPREHENSIVE REGEX for KaTeX detection.
  // Separated into:
  // - Environments ($$, \[)
  // - Functions with arguments (\sqrt{...}, \dfrac{...}) - UPDATED FOR DEEP NESTING
  // - Standalone symbols (\pi, \omega)
  // - Lazy Scripts (x^2)

  // List of functions that typically require arguments {}
  const funcs =
    'sqrt|frac|dfrac|mathrm|mathbf|text|textbf|textit|underline|sum|int|lim|vec|hat|bar|over|binom';

  // List of standalone symbols (Greek, operators) that don't necessarily need arguments
  const symbols =
    'alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|omicron|pi|varpi|rho|varrho|sigma|varsigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega|' +
    'arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|' +
    'log|ln|lg|exp|lim|' +
    'infty|pm|mp|approx|neq|leq|geq|le|ge|times|div|cdot|partial|nabla|forall|exists|empty|emptyset|to|rightarrow|leftarrow|leftrightarrow|implies|iff|angle|circ|degree|cdots|ldots|vdots|ddots|propto|sim|simeq|cong|perp|parallel';

  // Balanced `{…}` for regex fallback (dfrac is handled separately with real brace counting).
  let balancedBraces = '[^{}]*';
  for (let d = 0; d < 12; d++) {
    balancedBraces = `(?:[^{}]|{${balancedBraces}})*`;
  }

  const renderedBlocks: string[] = [];
  // Note: do not pre-render \\dfrac into sentinels here — that breaks $...$ blocks (e.g.
  // $\\sqrt{\\dfrac{a}{b}}$) by injecting BMP sentinels into math KaTeX must parse.

  // `$...$` split across one line break never matches `\$[^$\n]+?\$`; join into a single pair.
  {
    let mergeGuard = 0;
    let prevMerge = '';
    while (prevMerge !== processedText && mergeGuard < 48) {
      prevMerge = processedText;
      processedText = processedText.replace(/\$([^$\n]+)\r?\n[ \t]*([^$\n]*)\$/g, '$$$1 $2$$');
      mergeGuard++;
    }
  }

  processedText = normalizeTriangleriangleTypo(processedText);
  processedText = processedText.replace(/\\triangleriangle/gi, '\\Delta');

  const mathChemRegex = new RegExp(
    // 0. LaTeX environments stored bare in the stem (array/matrix/cases/aligned/tabular)
    '(\\\\begin\\{(array|tabular|matrix|pmatrix|bmatrix|vmatrix|Bmatrix|cases|aligned|align\\*?|gathered)\\}[\\s\\S]*?\\\\end\\{\\2\\}|' +
      // 1. Explicit Math Environments (\ce uses full balanced braces — nested ^{2+} etc.)
      '\\\\\\[[\\s\\S]*?\\\\\\]|\\\\\\(.*?\\\\\\)|\\\\ce\\{' +
      balancedBraces +
      '\\}|\\$\\$[\\s\\S]*?\\$\\$|\\$[^$\\n]+?\\$|' +
      // 2. Functions with braces (Depth 2 support)
      // Matches \cmd{arg1}{arg2} or \cmd{arg1}
      '\\\\(?:' +
      funcs +
      ')\\s*\\{' +
      balancedBraces +
      '\\}(?:\\s*\\{' +
      balancedBraces +
      '\\})?(?:\\s*[\\^_]\\s*(?:\\{[^{}]*\\}|[a-zA-Z0-9]))*|' +
      // 3. Standalone symbols + optional subscript/superscript (\\omega_0 — \b after \\omega alone fails)
      '\\\\(?:' +
      symbols +
      ')(?:_[a-zA-Z0-9]+|_\\{[^{}]+\\}|\\^[a-zA-Z0-9]+|\\^\\{[^{}]+\\})?\\b|' +
      // 4. Lazy Sub/Superscripts (trailing check)
      // Allows optional space around operator: x ^ 2
      // Do not peel `s^2` off SI units like `m/s^2`.
      '(?<![A-Za-z]\\/)(?<=[\\s\\w)\\]}.,:;+\\-*/=<>|]|^)[a-zA-Z0-9]*\\s*[\\^_]\\s*(?:\\{[a-zA-Z0-9+\\-]+\\}|[a-zA-Z0-9+\\-]+)(?=[\\s\\w)\\]}.,:;+\\-*/=<>|\\\\$]|$))',
    'gs',
  );

  processedText = processedText.replace(mathChemRegex, (match) => {
    let mathContent = '';
    let isDisplayMode = false;

    // Determine content and mode based on delimiters
    if (match.startsWith('$$') && match.endsWith('$$')) {
      mathContent = match.slice(2, -2);
      isDisplayMode = true;
    } else if (match.startsWith('$') && match.endsWith('$')) {
      mathContent = match.slice(1, -1);
      isDisplayMode = false;
    } else if (match.startsWith('\\[')) {
      mathContent = match.slice(2, -2);
      isDisplayMode = true;
    } else if (match.startsWith('\\(')) {
      mathContent = match.slice(2, -2);
      isDisplayMode = false;
    } else if (match.startsWith('\\ce{')) {
      mathContent = match; // KaTeX mhchem handles \ce{...} directly if loaded
      isDisplayMode = false;
    } else if (match.startsWith('\\begin{')) {
      // KaTeX has no tabular; array with the same column spec is equivalent. align* → aligned.
      mathContent = latexEnvironmentToKatex(match);
      isDisplayMode = true;
    } else {
      // It's a bare command (like \pi or \dfrac{...}) or exponent
      // Wrap it in standard LaTeX for KaTeX
      mathContent = match;
      isDisplayMode = false;
      if (/^mu_[sk]$/i.test(match.trim())) {
        mathContent = `\\mu_{${match.trim().slice(-1)}}`;
      }
    }

    mathContent = normalizeTriangleriangleTypo(mathContent);
    mathContent = mathContent.replace(/\\triangleriangle/gi, '\\Delta');
    mathContent = restoreMissingLatexBackslashes(mathContent);

    try {
      const renderedHtml = katex.renderToString(mathContent.trim(), {
        throwOnError: false,
        errorColor: '#000000', // FORCE BLACK for errors (no red font in paper)
        displayMode: isDisplayMode,
        trust: true,
        strict: false,
        // Do not override \\ce — breaks mhchem contrib. \\frac→\\dfrac for normal math only.
        macros: { ...KATEX_PAPER_MACROS },
      });
      renderedBlocks.push(renderedHtml);
      return ktxPlaceholder(renderedBlocks.length - 1);
    } catch (e) {
      console.error('KaTeX rendering error:', e);
      // Fallback: If it failed, strip the latex command and show text
      return match.replace(/^\\[a-zA-Z]+{/, '').replace(/}$/, '');
    }
  });

  // Bare operators outside $...$ (e.g. "2.99 \times 10^{-23}" with broken delimiters).
  const orphanOps =
    'approx|times|cdot|pm|mp|equiv|ne|leq|geq|le|ge|div|cdots|ldots|partial|nabla|infty|propto|sim|simeq|cong|perp|parallel';
  processedText = processedText.replace(new RegExp(`\\\\(${orphanOps})\\b`, 'g'), (match) => {
    try {
      const renderedHtml = katex.renderToString(
        normalizeTriangleriangleTypo(match).replace(/\\triangleriangle/gi, '\\Delta'),
        {
          throwOnError: false,
          errorColor: '#000000',
          displayMode: false,
          trust: true,
          strict: false,
          macros: { ...KATEX_PAPER_MACROS },
        },
      );
      renderedBlocks.push(renderedHtml);
      return ktxPlaceholder(renderedBlocks.length - 1);
    } catch {
      return match;
    }
  });

  // Last-resort sweep: nothing LaTeX-shaped may reach the page as raw text.
  // Catches `10^{-2}`, `L^{-1}`, `\text{ mol}`, `\dfrac{a}{b}` that slipped past the main regex
  // (e.g. adjacent to a backslash, or inside broken delimiters).
  const renderLeftover = (src: string): string => {
    try {
      // Already-rendered sentinels inside the span: KaTeX rejects PUA chars, so pass an ASCII token
      // through `\text{}` and swap the sentinel back into the produced HTML.
      let hadSentinel = false;
      const tex = restoreMissingLatexBackslashes(src.trim()).replace(
        new RegExp(`${KTX_START}([\\uE000-\\uF8FF])${KTX_END}`, 'g'),
        (_s, ch: string) => {
          hadSentinel = true;
          return `\\text{@@KTX${ch.charCodeAt(0) - KTX_CODE0}@@}`;
        },
      );
      let html = katex.renderToString(tex, {
        throwOnError: false,
        errorColor: '#000000',
        displayMode: false,
        trust: true,
        strict: false,
        output: hadSentinel ? 'html' : 'htmlAndMathml',
        macros: { ...KATEX_PAPER_MACROS },
      });
      if (hadSentinel) {
        html = html.replace(/@@KTX(\d+)@@/g, (_m, n: string) => ktxPlaceholder(Number(n)));
      }
      renderedBlocks.push(html);
      return ktxPlaceholder(renderedBlocks.length - 1);
    } catch {
      return src;
    }
  };
  const leftoverCmdWithArgs = new RegExp(
    '\\\\(?:[a-zA-Z]+|[,;:!])(?:\\s*\\{' +
      balancedBraces +
      '\\})*(?:\\s*[\\^_]\\s*(?:\\{' +
      balancedBraces +
      '\\}|[a-zA-Z0-9]))*',
    'g',
  );
  processedText = processedText.replace(leftoverCmdWithArgs, (m) => renderLeftover(m));
  processedText = processedText.replace(
    new RegExp(`([A-Za-z0-9)\\]]*)\\s*([\\^_])\\s*\\{(${balancedBraces})\\}`, 'g'),
    (_m, base: string, op: string, body: string) => renderLeftover(`${base}${op}{${body}}`),
  );

  // 3. FALLBACK formatting for remaining text symbols (Outside of LaTeX blocks)
  processedText = processedText.replace(/->/g, ' → ');
  processedText = processedText.replace(/=>/g, ' ⇒ ');
  processedText = processedText.replace(/<->/g, ' ↔ ');
  processedText = processedText.replace(/<=>/g, ' ⇔ ');

  // Safe HTML Conversion for text (KTX sentinels contain no & < > and survive this pass)
  processedText = processedText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  // Convert Markdown leftovers
  processedText = processedText.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
  processedText = processedText.replace(/\*(.*?)\*/g, '<i>$1</i>');
  processedText = processedText.replace(/\n/g, '<br />');

  // 4. Inject KaTeX HTML (sentinel → span; must run after escaping so markup is not mangled)
  const ktxSlotRe = new RegExp(`${KTX_START}([\\uE000-\\uF8FF])${KTX_END}`, 'g');
  // Sweeper blocks can contain nested sentinels (math rendered inside a repaired span) — resolve iteratively.
  for (let pass = 0; pass < 4 && ktxSlotRe.test(processedText); pass++) {
    ktxSlotRe.lastIndex = 0;
    processedText = processedText.replace(ktxSlotRe, (_, ch: string) => {
      const idx = ch.charCodeAt(0) - KTX_CODE0;
      const html = renderedBlocks[idx];
      return html ?? '';
    });
    ktxSlotRe.lastIndex = 0;
  }
  // Absolute last line of defence: a sentinel that could not be resolved must never reach the DOM.
  processedText = processedText.replace(
    new RegExp(`${KTX_START}[\\uE000-\\uF8FF]?${KTX_END}?`, 'g'),
    '',
  );

  return processedText;
};

/** Find byte index just after the matching `</table>` for a fragment that starts with `<table`. Handles nested tables. */
function findClosingTableTagEnd(html: string): number {
  const lower = html.toLowerCase();
  if (!lower.startsWith('<table')) return -1;
  let depth = 1;
  let pos = lower.indexOf('>', 0) + 1;
  while (pos < html.length && depth > 0) {
    const openAt = lower.indexOf('<table', pos);
    const closeAt = lower.indexOf('</table>', pos);
    if (closeAt === -1) return -1;
    if (openAt !== -1 && openAt < closeAt) {
      depth++;
      pos = openAt + 6;
    } else {
      depth--;
      pos = closeAt + '</table>'.length;
      if (depth === 0) return pos;
    }
  }
  return -1;
}

function sanitizeInlineTableHtml(html: string): string {
  try {
    const doc = new DOMParser().parseFromString(html.trim(), 'text/html');
    const table = doc.querySelector('table');
    if (!table) return '';
    table.querySelectorAll('*').forEach((el) => {
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') {
        el.remove();
        return;
      }
      [...el.attributes].forEach((attr) => {
        const n = attr.name.toLowerCase();
        if (tag === 'TD' || tag === 'TH') {
          if (n !== 'colspan' && n !== 'rowspan') el.removeAttribute(attr.name);
        } else if (tag === 'IMG') {
          if (n !== 'src' && n !== 'alt') el.removeAttribute(attr.name);
        } else {
          el.removeAttribute(attr.name);
        }
      });
      if (tag === 'IMG') {
        const src = el.getAttribute('src') || '';
        if (!/^https?:\/\//i.test(src) && !src.startsWith('data:image/')) {
          el.removeAttribute('src');
        }
        (el as HTMLImageElement).className = 'max-h-44 max-w-full object-contain mx-auto';
      }
    });
    table.className =
      'pyq-inline-table desc-exam-table w-full my-1 bg-transparent text-[1em] text-black';
    return table.outerHTML;
  } catch {
    return '';
  }
}

/**
 * Like {@link parsePseudoLatexAndMath} but leaves `<table>…</table>` regions as sanitized HTML (for match lists / column layouts).
 * Other segments still go through KaTeX / pseudo-LaTeX.
 */
export const parsePseudoLatexAndMathAllowTables = (text: string): string => {
  if (!text) return text;
  let result = '';
  let rest = text;
  while (rest.length > 0) {
    const idx = rest.search(/<table\b/i);
    if (idx === -1) {
      result += parsePseudoLatexAndMath(rest);
      break;
    }
    if (idx > 0) result += parsePseudoLatexAndMath(rest.slice(0, idx));
    const slice = rest.slice(idx);
    const end = findClosingTableTagEnd(slice);
    if (end === -1) {
      result += parsePseudoLatexAndMath(slice);
      break;
    }
    const tableHtml = slice.slice(0, end);
    const sanitized = sanitizeInlineTableHtml(tableHtml);
    result += sanitized || parsePseudoLatexAndMath(tableHtml.replace(/<[^>]+>/g, ' '));
    rest = slice.slice(end);
  }
  return result;
};

const SAFE_HTML_TAGS = new Set([
  'P',
  'DIV',
  'SPAN',
  'BR',
  'B',
  'I',
  'STRONG',
  'EM',
  'U',
  'SUB',
  'SUP',
  'UL',
  'OL',
  'LI',
  'TABLE',
  'THEAD',
  'TBODY',
  'TFOOT',
  'TR',
  'TH',
  'TD',
  'CAPTION',
  'HR',
  'PRE',
  'CODE',
]);

function sanitizeSafeHtmlTree(root: HTMLElement): void {
  const all = Array.from(root.querySelectorAll('*'));
  for (const el of all) {
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT') {
      el.remove();
      continue;
    }
    if (!SAFE_HTML_TAGS.has(tag)) {
      const parent = el.parentNode;
      if (!parent) {
        el.remove();
        continue;
      }
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      el.remove();
      continue;
    }
    [...el.attributes].forEach((attr) => {
      const n = attr.name.toLowerCase();
      if (n.startsWith('on') || n === 'style' || n === 'srcdoc') {
        el.removeAttribute(attr.name);
        return;
      }
      if (tag === 'TD' || tag === 'TH') {
        if (n !== 'colspan' && n !== 'rowspan' && n !== 'class') el.removeAttribute(attr.name);
        return;
      }
      if (
        tag === 'DIV' ||
        tag === 'SPAN' ||
        tag === 'P' ||
        tag === 'TABLE' ||
        tag === 'PRE' ||
        tag === 'CODE'
      ) {
        if (n === 'class') {
          // Keep only known utility classes (e.g. table-scroll)
          const allowed = (attr.value || '')
            .split(/\s+/)
            .filter(
              (c) =>
                c === 'table-scroll' ||
                c === 'math-content' ||
                c === 'desc-flowchart' ||
                c === 'desc-exam-table' ||
                c === 'desc-flow' ||
                c === 'desc-flow-box' ||
                c === 'desc-flow-arrow' ||
                c.startsWith('pyq-'),
            )
            .join(' ');
          if (allowed) el.setAttribute('class', allowed);
          else el.removeAttribute('class');
        } else {
          el.removeAttribute(attr.name);
        }
        return;
      }
      el.removeAttribute(attr.name);
    });
  }

  // Prefer converting leftover ASCII flowchart <pre> into boxes if still present
  // (formatDescriptiveStem usually already did this). Leave plain <pre> unstyled dark.

  root.querySelectorAll('div.desc-flow').forEach((flow) => {
    flow.classList.add(
      'desc-flow',
      'my-2',
      'flex',
      'w-full',
      'max-w-[90mm]',
      'flex-col',
      'items-stretch',
      'bg-white',
      'text-[1em]',
      'leading-[inherit]',
      'text-black',
    );
  });
  root.querySelectorAll('div.desc-flow-box').forEach((box) => {
    box.classList.add(
      'desc-flow-box',
      'border',
      'border-black',
      'bg-white',
      'px-2',
      'py-1.5',
      'text-center',
      'text-[1em]',
      'font-normal',
      'leading-[inherit]',
      'text-black',
    );
  });
  root.querySelectorAll('div.desc-flow-arrow').forEach((arrow) => {
    arrow.classList.add(
      'desc-flow-arrow',
      'flex',
      'h-[1.15em]',
      'items-center',
      'justify-center',
      'bg-transparent',
      'text-[1em]',
      'leading-none',
      'text-black',
    );
    if (!String(arrow.textContent || '').trim()) arrow.textContent = '↓';
  });

  root.querySelectorAll('table').forEach((table) => {
    table.classList.add(
      'desc-exam-table',
      'border-collapse',
      'w-full',
      'my-2',
      'bg-white',
      'text-[1em]',
      'leading-[inherit]',
      'text-black',
      '[&_td]:border',
      '[&_td]:border-black',
      '[&_td]:bg-white',
      '[&_td]:px-1.5',
      '[&_td]:py-1',
      '[&_th]:border',
      '[&_th]:border-black',
      '[&_th]:bg-white',
      '[&_th]:px-1.5',
      '[&_th]:py-1',
      '[&_th]:font-bold',
      '[&_th]:text-left',
      '[&_th]:text-black',
    );
    // Strip leftover tinted fills from model HTML
    table.querySelectorAll('td, th').forEach((cell) => {
      (cell as HTMLElement).style.backgroundColor = '';
      (cell as HTMLElement).style.background = '';
      (cell as HTMLElement).classList.remove('bg-zinc-50', 'bg-muted', 'bg-gray-100');
    });
    const parent = table.parentElement;
    if (
      parent &&
      parent !== root &&
      parent.tagName === 'DIV' &&
      parent.classList.contains('table-scroll')
    ) {
      return;
    }
    if (parent) {
      const wrap = root.ownerDocument.createElement('div');
      wrap.className = 'table-scroll';
      parent.insertBefore(wrap, table);
      wrap.appendChild(table);
    }
  });
}

/**
 * Render stems that mix safe HTML (tables, paragraphs) with KaTeX / pseudo-LaTeX.
 * Text nodes are processed by {@link parsePseudoLatexAndMath}; allowlisted tags are kept.
 */
export const parsePseudoLatexAndMathAllowSafeHtml = (text: string): string => {
  if (!text) return text;
  const looksHtml = /<\/?[a-z][\s\S]*>/i.test(text);
  if (!looksHtml) return parsePseudoLatexAndMath(text);

  try {
    if (typeof DOMParser === 'undefined') {
      return parsePseudoLatexAndMathAllowTables(text);
    }
    const doc = new DOMParser().parseFromString(
      `<div id="__mock_root__">${text}</div>`,
      'text/html',
    );
    const root = doc.getElementById('__mock_root__');
    if (!root) return parsePseudoLatexAndMathAllowTables(text);

    sanitizeSafeHtmlTree(root);

    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode as Text);

    for (const node of textNodes) {
      const raw = node.textContent ?? '';
      if (!raw.trim()) continue;
      const parent = node.parentElement;
      if (parent?.closest('script, style')) continue;
      const html = parsePseudoLatexAndMath(raw);
      const holder = doc.createElement('span');
      holder.innerHTML = html;
      const frag = doc.createDocumentFragment();
      while (holder.firstChild) frag.appendChild(holder.firstChild);
      node.parentNode?.replaceChild(frag, node);
    }

    return root.innerHTML;
  } catch {
    return parsePseudoLatexAndMathAllowTables(text);
  }
};

export const stripLatexAndMarkup = (text: string): string => {
  if (!text) return text;
  let strippedText = text;
  // Strip LaTeX blocks
  strippedText = strippedText.replace(
    /(\\[.*?\\]|\\\(.*?\\\)|\\ce\{(?:[^{}]|{[^{}]*})*\}|\$\$.*?\$\$|\$.*?\$)/gs,
    '',
  );
  // Strip bare LaTeX commands
  strippedText = strippedText.replace(/\\[a-zA-Z]+\{.*?\}/g, '');
  // Strip Markdown
  strippedText = strippedText.replace(/\*\*(.*?)\*\*/g, '$1');
  strippedText = strippedText.replace(/\*(.*?)\*/g, '$1');
  // Normalize arrows
  strippedText = strippedText.replace(/->/g, '→');
  strippedText = strippedText.replace(/=>/g, '⇒');
  strippedText = strippedText.replace(/\n/g, ' ');
  return strippedText.trim();
};
