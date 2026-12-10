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
export function latexEnvironmentToKatex(env: string): string {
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
export function transformOutsideMath(text: string, transform: (prose: string) => string): string {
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

export function transformDelimitedMathBodies(
  text: string,
  transform: (body: string) => string,
): string {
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
