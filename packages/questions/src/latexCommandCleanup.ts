import { endOfBalancedGroup } from './latexSegments';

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
export function unwrapTextWrappedSymbolCommands(str: string): string {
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

export function unwrapTextWrappedMathCommands(str: string): string {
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
          while (p < result.length && /\s/.test(result[p] ?? '')) p++;
          if (p >= result.length || result[p] !== '{') continue;
          const endCmd = endOfBalancedGroup(result, p);
          if (endCmd === null || endCmd > closeK) continue;
          let spanEnd = endCmd;
          if (mc === '\\dfrac' || mc === '\\frac') {
            let p2 = spanEnd;
            while (p2 < result.length && /\s/.test(result[p2] ?? '')) p2++;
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
export function normalizeCoordinationAndChemistryLatex(s: string): string {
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
