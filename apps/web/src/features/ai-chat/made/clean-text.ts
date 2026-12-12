/**
 * Links and pictures in what the assistant made. The app's security policy
 * loads no pictures from other sites (and we do not proxy them), so an
 * outside image or link must never show up as raw text, and its underscores
 * must never reach the maths renderer. Only same-origin /files/ pictures can
 * be shown; everything else is dropped (a link keeps its words).
 */

/** `![alt](url "title")`, with or without angle brackets around the url. */
const MD_IMAGE = /!\[([^\]\n]*)\]\(\s*<?([^)\s>]*)>?(?:\s+["'][^"'\n]*["'])?\s*\)/g;
/** `[words](url)`: keeps the words. */
const MD_LINK =
  /\[([^\]\n]+)\]\(\s*<?(?:https?:\/\/|www\.|\/)[^)\s>]*>?(?:\s+["'][^"'\n]*["'])?\s*\)/gi;
/** A bare web address, `<https://…>` included. */
const BARE_URL = /<?\b(?:https?:\/\/|www\.)[^\s<>()]+(?:\([^\s()]*\)[^\s<>()]*)*>?/gi;
/** An HTML picture tag. */
const HTML_IMG = /<img\b[^>]*>/gi;

/** Only pictures the app serves itself (R2 under /files/) can be shown. */
export const filesImage = (raw: string): string | undefined => {
  const path = raw.trim().split(/\s+/)[0] ?? '';
  return /^\/files\/[a-z0-9_-]+\/[^\s"'<>]+$/i.test(path) && !path.includes('..')
    ? path
    : undefined;
};

export interface MadeImage {
  alt: string;
  /** A same-origin /files/ path, or undefined for an outside picture (never shown). */
  src: string | undefined;
}

/** The markdown pictures in a piece of text, in order. */
export function imagesIn(text: string): MadeImage[] {
  return [...text.matchAll(MD_IMAGE)].map((m) => ({
    alt: (m[1] ?? '').trim(),
    src: filesImage(m[2] ?? ''),
  }));
}

/** The text without pictures, links' addresses or bare web addresses. */
export function stripLinks(text: string): string {
  if (!/[[<]|https?:|www\./i.test(text)) return text;
  return text
    .replace(MD_IMAGE, ' ')
    .replace(HTML_IMG, ' ')
    .replace(MD_LINK, '$1')
    .replace(BARE_URL, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

/** A whole block, line by line, without pictures or web addresses (JSON is left to its reader). */
export function cleanBlock(source: string): string {
  const s = source.trim();
  if (s.startsWith('{') || s.startsWith('[')) return source;
  return source
    .split('\n')
    .map((line) => {
      if (!/[[<]|https?:|www\./i.test(line)) return line;
      const indent = /^\s*/.exec(line)?.[0] ?? '';
      return onlyLinks(line) ? '' : indent + stripLinks(line);
    })
    .join('\n');
}

/** Whether a line is only a picture or link (nothing left once they are taken out). */
export const onlyLinks = (text: string) =>
  stripLinks(text)
    .replace(/^[-*•]\s*/, '')
    .trim() === '';

const SUB: Record<string, string> = Object.fromEntries(
  [...'0123456789+-'].map((c, i) => [c, '₀₁₂₃₄₅₆₇₈₉₊₋'[i] ?? c]),
);
const SUP: Record<string, string> = Object.fromEntries(
  [...'0123456789+-n'].map((c, i) => [c, '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ'[i] ?? c]),
);
const SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: 'Σ',
  tau: 'τ',
  phi: 'φ',
  omega: 'ω',
  Omega: 'Ω',
  infty: '∞',
  times: '×',
  div: '÷',
  cdot: '·',
  pm: '±',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  approx: '≈',
  propto: '∝',
  degree: '°',
  circ: '°',
  rightarrow: '→',
  to: '→',
  leftarrow: '←',
  rightleftharpoons: '⇌',
  sqrt: '√',
};
const sub = (s: string) => [...s].map((c) => SUB[c] ?? c).join('');
const sup = (s: string) => [...s].map((c) => SUP[c] ?? c).join('');

/** \ce{SO4^2-} as SO₄²⁻: digits after an element are subscripts. */
const chemistry = (formula: string) =>
  formula
    .replace(/\^\{?([0-9+-]+)\}?/g, (_, c: string) => sup(c))
    .replace(/([A-Za-z)\]])(\d+)/g, (_, a: string, d: string) => `${a}${sub(d)}`)
    .replace(/\s*->\s*/g, ' → ')
    .replace(/\s*<=>\s*/g, ' ⇌ ');

/**
 * Text for places that cannot draw maths (a PowerPoint text box, a mind-map
 * node, a file name): no links, no $ signs, and common LaTeX as Unicode.
 */
export function madePlain(text: string): string {
  return stripLinks(text)
    .replace(/\\ce\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, f: string) => chemistry(f))
    .replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
    .replace(/\\(?:text|mathrm|mathbf)\{([^{}]*)\}/g, '$1')
    .replace(/\\([A-Za-z]+)/g, (m, name: string) => SYMBOLS[name] ?? (name.length > 1 ? '' : m))
    .replace(/\^\{([^{}]+)\}|\^([0-9n+-])/g, (_, a?: string, b?: string) => sup(a ?? b ?? ''))
    .replace(/_\{([0-9+-]+)\}|_([0-9])/g, (_, a?: string, b?: string) => sub(a ?? b ?? ''))
    .replace(/\$\$?/g, '')
    .replace(/\\[,;!]/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
