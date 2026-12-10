import { restoreMissingLatexBackslashes } from './latexBackslashes';
import {
  normalizeCoordinationAndChemistryLatex,
  unwrapTextWrappedMathCommands,
  unwrapTextWrappedSymbolCommands,
} from './latexCommandCleanup';
import { transformDelimitedMathBodies, transformOutsideMath } from './latexMathBodies';
import {
  convertBalancedParenSlashes,
  convertBalancedSqrtParens,
  fractionOperandsContainInlineMath,
  hasUnclosedScriptGroupToken,
  isImmediatelyAfterScriptOperator,
  isInsideSimpleScriptGroup,
  isPhysicsUnitSlash,
  normalizeTriangleriangleTypo,
  protectMhchemSegments,
  protectTextLikeSegments,
  restoreMhchemSegments,
  restoreTextLikeSegments,
} from './latexSegments';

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
