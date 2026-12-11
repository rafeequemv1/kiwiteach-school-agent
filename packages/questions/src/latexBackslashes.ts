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

export function restoreMissingLatexBackslashes(math: string): string {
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

export function wrapBareLatexSnippet(text: string): string {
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
