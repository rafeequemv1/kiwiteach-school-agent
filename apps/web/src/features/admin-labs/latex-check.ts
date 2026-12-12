import { parsePseudoLatexAndMath } from '@kiwiteach/questions/latex';

/**
 * Finds LaTeX that the app's question renderer (the same one every question
 * screen uses) cannot draw: KaTeX parse errors, commands KaTeX does not know
 * (it shows them as raw text), LaTeX left outside maths, and stray $ signs.
 */

export type LatexProblem = { kind: 'katex' | 'raw' | 'dollar'; detail: string };

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#39;': "'",
  '&nbsp;': ' ',
};
const decode = (s: string) =>
  s.replace(/&(?:amp|lt|gt|quot|nbsp|#x27|#39);/g, (e) => ENTITIES[e] ?? e);

export function problemsInHtml(html: string): LatexProblem[] {
  const out: LatexProblem[] = [];
  const seen = new Set<string>();
  const add = (p: LatexProblem) => {
    const key = `${p.kind}:${p.detail}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  };
  for (const m of html.matchAll(/<span class="katex-error" title="([^"]*)"/g)) {
    add({
      kind: 'katex',
      detail: decode(m[1] ?? '').replace(/^ParseError: KaTeX parse error: /, ''),
    });
  }
  const text = decode(
    html
      .replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '')
      .replace(/<span class="katex-error"[^>]*>[\s\S]*?<\/span>/g, '')
      // KaTeX draws each symbol twice (MathML for readers, HTML for the eye); keep one.
      .replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, '')
      .replace(/<[^>]+>/g, ' '),
  );
  for (const m of text.matchAll(/\\[a-zA-Z]+/g)) add({ kind: 'raw', detail: m[0] });
  if (text.includes('$')) add({ kind: 'dollar', detail: '$' });
  return out;
}

/** Problems in one piece of question text, rendered as the app renders it. */
export function latexProblems(text: string): LatexProblem[] {
  if (!text.trim()) return [];
  return problemsInHtml(parsePseudoLatexAndMath(text));
}
