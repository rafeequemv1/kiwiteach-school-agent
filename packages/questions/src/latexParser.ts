import katex from 'katex';
import 'katex/dist/katex.min.css';
/** ESM entry — must match `katex` package import (not UMD `dist/contrib/mhchem.js` or \\ce never registers). */
import 'katex/contrib/mhchem';
import { restoreMissingLatexBackslashes, wrapBareLatexSnippet } from './latexBackslashes';
import { latexEnvironmentToKatex } from './latexMathBodies';
import { preprocessLatex } from './latexPreprocess';
import {
  findClosingTableTagEnd,
  sanitizeInlineTableHtml,
  sanitizeSafeHtmlTree,
} from './latexSafeHtml';
import {
  KATEX_PAPER_MACROS,
  KTX_CODE0,
  KTX_END,
  KTX_START,
  ktxPlaceholder,
  normalizeTriangleriangleTypo,
} from './latexSegments';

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
        trust: false, // no \href, \url, \includegraphics or \html*: no links or markup from text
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
          trust: false, // no \href, \url, \includegraphics or \html*: no links or markup from text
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
        trust: false, // no \href, \url, \includegraphics or \html*: no links or markup from text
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

  // An answer blank (a run of full-width low lines) never breaks across two lines.
  processedText = processedText.replace(/\uFF3F(?=\uFF3F)/g, '\uFF3F\u2060');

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
